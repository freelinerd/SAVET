#requires -Version 5.1
[CmdletBinding()]
param(
    [ValidateSet('Check', 'Install', 'Rollback')][string]$Mode = 'Check',
    [string]$DeployRoot = 'C:\SAVET-DEPLOY',
    [string]$EnvFile = 'C:\SAVET-BACKEND\backend\.env',
    [ValidatePattern('^[a-zA-Z0-9_-]+$')][string]$AppName = 'savet-backend',
    [ValidateRange(1, 65535)][int]$Port = 3000,
    [switch]$RetryBlocked
)

function Get-SavetReleaseAsset($Release) {
    if ($Release.draft -or $Release.prerelease -or ($Release.immutable -ne $true) -or
        $Release.tag_name -notmatch '^prod-v(\d+)\.(\d+)\.(\d+)$') {
        throw 'Only published immutable prod-vX.Y.Z releases are accepted.'
    }
    $assets = @($Release.assets | Where-Object { $_.name -ceq "savet-$($Release.tag_name).zip" })
    if ($assets.Count -ne 1 -or $assets[0].digest -notmatch '^sha256:[a-f0-9]{64}$' -or
        $assets[0].id -notmatch '^[1-9]\d*$') {
        throw 'The release has no verifiable SAVET package.'
    }
    return $assets[0]
}

function Confirm-SavetPackage([string]$File, [string]$Digest) {
    $actual = (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash
    if ("sha256:$actual" -ine $Digest) { throw 'The package SHA-256 does not match GitHub.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($File)
    try {
        foreach ($entry in $zip.Entries) {
            $name = $entry.FullName
            if ($name -notmatch '^(admin|assets|backend)/' -or $name -match '(^|/)\.\.?(/|$)|[:\\]|(^|/)\.env') {
                throw 'The ZIP contains an unexpected path.'
            }
        }
        foreach ($required in 'admin/index.html', 'admin/panel-ui.css', 'backend/server.js', 'backend/package-lock.json') {
            if (-not $zip.GetEntry($required)) { throw "Missing package file: $required" }
        }
    } finally { $zip.Dispose() }
}

function Invoke-SavetPm2 {
    & $script:SavetPm2 @args | Out-Null
    if ($LASTEXITCODE) { throw "PM2 command failed: $($args[0])" }
}

function Get-SavetApp {
    $raw = & $script:SavetPm2 jlist
    if ($LASTEXITCODE) { throw 'Cannot read the PM2 process list.' }
    $apps = @(($raw -join "`n" | ConvertFrom-Json) | Where-Object { $_.name -ceq $AppName })
    if ($apps.Count -gt 1) { throw "More than one PM2 instance named $AppName." }
    if ($apps.Count -eq 1) { return $apps[0] }
}

function Wait-SavetHealth([string]$Tag, [int]$Tries = 30) {
    for ($i = 0; $i -lt $Tries; $i++) {
        try {
            $app = Get-SavetApp
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 3
            if ($app.pm2_env.status -eq 'online' -and $health.ok -eq $true -and
                $health.service -eq 'SAVET API' -and [string]$health.release -ceq $Tag) {
                $listener = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
                    Where-Object OwningProcess -EQ $app.pid)
                if ($listener.Count) { return }
            }
        } catch {}
        Start-Sleep -Seconds 2
    }
    throw "Health check failed for SAVET at local port $Port."
}

function Set-SavetRuntime([string]$Tag) {
    $env:SAVET_ENV_FILE = $script:SavetEnv
    $env:SAVET_RELEASE = $Tag
    $env:NODE_ENV = 'production'
    $env:DEV_MODE = 'false'
    $env:QA_MODE = 'false'
    $env:PORT = [string]$Port
}

function Start-SavetVersion($Version) {
    Set-SavetRuntime ([string]$Version.tag)
    $cwd = (Resolve-Path -LiteralPath $Version.cwd).Path
    $entry = (Resolve-Path -LiteralPath (Join-Path $cwd 'server.js')).Path
    Invoke-SavetPm2 start $entry --name $AppName --cwd $cwd
    Wait-SavetHealth ([string]$Version.tag)
    Invoke-SavetPm2 save
}

function Switch-SavetVersion($Target, $Current) {
    try {
        Invoke-SavetPm2 delete $AppName
        Start-SavetVersion $Target
    } catch {
        $reason = $_.Exception.Message
        try {
            if (Get-SavetApp) { Invoke-SavetPm2 delete $AppName }
            Start-SavetVersion $Current
        } catch {
            throw "Update failed and rollback needs manual attention. Previous folder: $($Current.cwd)."
        }
        throw "Update failed; the previous SAVET process was restored. $reason"
    }
}

function Save-SavetState($State) {
    $temp = "$script:SavetStatePath.tmp"
    $State | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $temp -Encoding UTF8
    Move-Item -LiteralPath $temp -Destination $script:SavetStatePath -Force
}

function Read-SavetLatest {
    try {
        Invoke-RestMethod -Uri "$script:SavetRepoApi/releases/latest" -Headers $script:SavetHeaders -TimeoutSec 15
    } catch {
        if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 404) { return $null }
        throw
    }
}

function Invoke-SavetUpdate {
    if ($Mode -eq 'Check') {
        $release = Read-SavetLatest
        if (-not $release) { Write-Output 'No published production release.'; return }
        $asset = Get-SavetReleaseAsset $release
        Write-Output "Approved release: $($release.tag_name) ($($asset.digest)). No changes made."
        return
    }
    $script:SavetEnv = (Resolve-Path -LiteralPath $EnvFile).Path
    $script:SavetPm2 = (Get-Command pm2.cmd -CommandType Application).Source
    $node = (Get-Command node.exe -CommandType Application).Source
    $npm = (Get-Command npm.cmd -CommandType Application).Source
    New-Item -ItemType Directory -Path $DeployRoot -Force | Out-Null
    $root = (Resolve-Path -LiteralPath $DeployRoot).Path
    $script:SavetStatePath = Join-Path $root 'state.json'
    $lock = [IO.File]::Open((Join-Path $root 'update.lock'), 'OpenOrCreate', 'Write', 'None')
    try {
        $state = if (Test-Path -LiteralPath $script:SavetStatePath) {
            Get-Content -LiteralPath $script:SavetStatePath -Raw | ConvertFrom-Json
        } else { [pscustomobject]@{ current = $null; previous = $null; blockedTag = '' } }
        $app = Get-SavetApp
        if (-not $app -or $app.pm2_env.exec_mode -ne 'fork_mode') {
            throw 'An existing single SAVET PM2 process in fork mode is required.'
        }
        $cwd = (Resolve-Path -LiteralPath $app.pm2_env.pm_cwd).Path
        if ($app.pm2_env.pm_exec_path -ine (Join-Path $cwd 'server.js')) {
            throw 'PM2 is not running server.js directly. Review the one-time setup.'
        }
        $currentTag = [string]$app.pm2_env.env.SAVET_RELEASE
        $current = [pscustomobject]@{ cwd = $cwd; tag = $currentTag }
        Wait-SavetHealth $currentTag 2

        if ($Mode -eq 'Rollback') {
            if (-not $state.previous -or $state.current.cwd -ine $cwd) { throw 'No recorded previous version for this process.' }
            Switch-SavetVersion $state.previous $current
            Save-SavetState @{ current = $state.previous; previous = $null; blockedTag = $currentTag }
            Write-Output 'Previous SAVET version restored.'
            return
        }
        $release = Read-SavetLatest
        if (-not $release) { Write-Output 'No published production release.'; return }
        $tag = [string]$release.tag_name
        if (($tag -eq $state.blockedTag -and -not $RetryBlocked) -or $tag -eq $currentTag) { return }
        $asset = Get-SavetReleaseAsset $release
        if ($currentTag -and [version]$tag.Substring(6) -le [version]$currentTag.Substring(6)) { return }
        try {
            $folder = Join-Path $root ("releases\$tag-" + [guid]::NewGuid().ToString('N'))
            New-Item -ItemType Directory -Path $folder -Force | Out-Null
            $zip = Join-Path $folder 'release.zip'
            $headers = $script:SavetHeaders.Clone()
            $headers.Accept = 'application/octet-stream'
            Invoke-WebRequest -UseBasicParsing -Uri "$script:SavetRepoApi/releases/assets/$($asset.id)" -Headers $headers -OutFile $zip -TimeoutSec 120
            Confirm-SavetPackage $zip $asset.digest
            Expand-Archive -LiteralPath $zip -DestinationPath $folder
            $target = [pscustomobject]@{ cwd = (Join-Path $folder 'backend'); tag = $tag }
            Set-SavetRuntime $tag
            Push-Location -LiteralPath $target.cwd
            try {
                & $npm ci --omit=dev
                if ($LASTEXITCODE) { throw 'Dependency installation failed.' }
                & $node server.js --check-schema
                if ($LASTEXITCODE) { throw 'Database preflight failed. Review schema without stopping the active version.' }
            } finally { Pop-Location }
            Switch-SavetVersion $target $current
        } catch {
            $state.blockedTag = $tag
            Save-SavetState $state
            throw
        }
        Save-SavetState @{ current = $target; previous = $current; blockedTag = '' }
        Write-Output "Installed $tag successfully."
    } finally { $lock.Dispose() }
}

if ($MyInvocation.InvocationName -ne '.') {
    $ErrorActionPreference = 'Stop'
    $script:SavetRepoApi = 'https://api.github.com/repos/freelinerd/SAVET'
    $script:SavetHeaders = @{
        Accept = 'application/vnd.github+json'
        'User-Agent' = 'SAVET-Production-Updater'
        'X-GitHub-Api-Version' = '2026-03-10'
    }
    if ($env:SAVET_RELEASE_TOKEN) { $script:SavetHeaders.Authorization = "Bearer $env:SAVET_RELEASE_TOKEN" }
    Invoke-SavetUpdate
}
