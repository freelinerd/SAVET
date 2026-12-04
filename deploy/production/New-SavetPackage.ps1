#requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^prod-v\d+\.\d+\.\d+$')][string]$Tag,
    [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [Parameter(Mandatory)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$archive = Join-Path (Resolve-Path -LiteralPath $OutputDirectory).Path "savet-$Tag.zip"
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$paths = @(git -C $root ls-tree -r --name-only $Commit)
if ($LASTEXITCODE) { throw 'Cannot list the commit to package.' }
$files = @($paths | Where-Object {
    $_ -match '^admin/.+\.(html|css|js)$' -or
    $_ -match '^assets/.+\.(png|jpe?g|webp|svg|mp3|woff2)$' -or
    $_ -match '^backend/(server\.js|package(-lock)?\.json)$' -or
    ($_ -match '^backend/src/.+\.js$' -and $_ -notmatch '/(seed[^/]*|test[^/]*|smokeQa|bootstrapQa)\.js$')
})
foreach ($required in 'admin/index.html', 'admin/panel-ui.css', 'backend/server.js', 'backend/package-lock.json', 'assets/logo_hermandad.png') {
    if ($required -cnotin $files) { throw "Missing release file: $required" }
}
git -C $root archive --format=zip --output=$archive $Commit -- @files
if ($LASTEXITCODE) { throw 'Cannot create the release ZIP.' }
$hash = Get-FileHash -LiteralPath $archive -Algorithm SHA256
. (Join-Path $PSScriptRoot 'Update-Savet.ps1')
Confirm-SavetPackage $archive "sha256:$($hash.Hash)"
$hash
