param([switch]$EmblemsV2)

$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot '../assets/source/shared/ui/ui_gods_hero_kit_v01.ps1') -EmblemsV2:$EmblemsV2
