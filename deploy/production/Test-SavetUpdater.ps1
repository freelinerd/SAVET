#requires -Version 5.1
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Update-Savet.ps1')

function Assert-Rejected([scriptblock]$Check) {
    try { & $Check } catch { return }
    throw 'Expected the validation to reject this candidate.'
}

$release = [pscustomobject]@{
    draft = $false; prerelease = $false; immutable = $true; tag_name = 'prod-v1.2.3'
    assets = @([pscustomobject]@{ name = 'savet-prod-v1.2.3.zip'; digest = 'sha256:' + ('a' * 64); id = 1 })
}
if ((Get-SavetReleaseAsset $release).id -ne 1) { throw 'Package selection failed.' }
foreach ($field in 'draft', 'prerelease') {
    $release.$field = $true
    Assert-Rejected { Get-SavetReleaseAsset $release }
    $release.$field = $false
}
$release.immutable = $false
Assert-Rejected { Get-SavetReleaseAsset $release }
$release.immutable = $true
$release.assets[0].digest = 'invalid'
Assert-Rejected { Get-SavetReleaseAsset $release }

$events = New-Object 'System.Collections.Generic.List[string]'
function Invoke-SavetPm2 { $null = $events.Add($args -join ' ') }
function Get-SavetApp { return $true }
function Start-SavetVersion($Version) {
    $null = $events.Add("start $($Version.tag)")
    if ($Version.tag -eq 'prod-v1.2.3') { throw 'Simulated startup failure.' }
}
Assert-Rejected {
    Switch-SavetVersion @{ tag = 'prod-v1.2.3' } @{ tag = 'prod-v1.2.2' }
}
if (($events -join ';') -ne 'delete savet-backend;start prod-v1.2.3;delete savet-backend;start prod-v1.2.2') {
    throw 'The previous version was not restored after the simulated failure.'
}
Write-Output 'Release validation and failure rollback verified with mock PM2.'
