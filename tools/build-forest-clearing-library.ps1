$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
$rasterFiles='ForestRaster.cs','ForestCombatRaster.cs','ForestClearingArt.cs'
Add-Type -Path @($rasterFiles | ForEach-Object {Join-Path $PSScriptRoot $_}) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

$props=[ordered]@{
    forest_prop_canopy=@{count=3;source='assets/source/biomes/forest/forest_props_v01.png'}
    forest_prop_rock=@{count=3;source='assets/source/biomes/forest/forest_rock_bank_v01.png'}
    forest_prop_rune_tree=@{count=1;source='assets/source/biomes/forest/forest_props_v01.png'}
}
$palettePath='assets/source/shared/pickups/clearing_pickup_palettes_v01.json'
$palettes=Get-Content -LiteralPath (Resolve-Project $palettePath) -Raw | ConvertFrom-Json -AsHashtable

function Export-SceneAsset($id,$frames,$columns,$cell,$pivot,$clips,$folder,$source) {
    $stem="${id}_v01"
    [ForestCombatRaster]::PackEffect($frames.ToArray(),$columns,
        (Resolve-Project "assets/processed/$folder/$stem.png"),
        (Resolve-Project "public/assets/atlases/$stem.png"),$true)
    $meta=Atlas-Meta $stem $id $columns $cell $frames.Count $pivot $clips
    $meta.sourcePath=$source
    if($clips.Count -eq 0) { $meta.variants=@(0..($frames.Count-1)) }
    if($id.StartsWith('pickup_xp_')) { $meta.xp=$palettes[$id].xp }
    Write-Json "public/assets/atlases/$stem.json" $meta
}

$oak=Open-Image 'assets/processed/biomes/forest/forest_prop_oak.png'
$rock=Open-Image 'assets/source/biomes/forest/forest_rock_bank_v01.png'
try {
    foreach($id in $props.Keys) {
        $profile=$props[$id]
        $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
        try {
            foreach($i in 0..($profile.count-1)) {
                switch($id) {
                    'forest_prop_canopy' { $frames.Add([ForestClearingArt]::Canopy($oak,$i)) }
                    'forest_prop_rock' { $frames.Add([ForestClearingArt]::Rocks($rock,$i)) }
                    'forest_prop_rune_tree' { $frames.Add([ForestClearingArt]::RuneTree($oak)) }
                }
            }
            Export-SceneAsset $id $frames $profile.count 256 @{x=128;y=220} ([ordered]@{}) 'biomes/forest' $profile.source
        } finally { foreach($bitmap in $frames) { $bitmap.Dispose() } }
    }
} finally { $oak.Dispose(); $rock.Dispose() }

$folder='shared/pickups'
New-Item -ItemType Directory -Force (Resolve-Project "assets/processed/$folder") | Out-Null
foreach($id in $palettes.Keys) {
    $profile=$palettes[$id]
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    try {
        foreach($i in 0..5) {
            $frames.Add([ForestClearingArt]::Pickup($profile.shape,$profile.light,$profile.mid,$profile.shade,
                ($id -eq 'pickup_chest_final'),$i))
        }
        $chest=$profile.shape -eq 'chest'
        $clips=if($chest) {
            [ordered]@{
                closed=(Clip 'closed' 'omni' 6 $true @(0))
                opening=(Clip 'opening' 'omni' 12 $false (0..5) @(@{offset=5;frame=5;event='open_pose_ready'}))
                open=(Clip 'open' 'omni' 6 $true @(5))
            }
        } else {
            [ordered]@{idle=(Clip 'idle' 'omni' $(if($profile.shape -eq 'coin'){11}else{7}) $true (0..5))}
        }
        $pivot=@{x=64;y=$(if($chest){116}else{105})}
        Export-SceneAsset $id $frames 3 128 $pivot $clips $folder $palettePath
    } finally { foreach($bitmap in $frames) { $bitmap.Dispose() } }
}
