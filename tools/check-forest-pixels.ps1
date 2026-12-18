# Check the pixels that are part of the pilot's import contract.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
function Open-Image($file) { [Drawing.Bitmap]::new((Join-Path $root $file)) }

foreach ($id in @('forest_tile_forest_floor','forest_tile_path')) {
    $bmp = Open-Image "public/assets/tiles/$id.png"
    try {
        foreach ($i in 0..127) {
            if ($bmp.GetPixel(0,$i).ToArgb() -ne $bmp.GetPixel(127,$i).ToArgb() -or
                $bmp.GetPixel($i,0).ToArgb() -ne $bmp.GetPixel($i,127).ToArgb()) {
                throw "Opposite borders differ: $id at $i"
            }
        }
    } finally { $bmp.Dispose() }
}

# Four distinct edge states in either axis. Identical corner bits must imply
# pixel-identical edges for every mask that shares those bits.
$atlas = Open-Image 'public/assets/tiles/forest_ground_transitions.png'
try {
    $vertical = @{}
    $horizontal = @{}
    foreach ($mask in 0..15) {
        $x = ($mask % 4) * 128
        $y = [int][math]::Floor($mask / 4) * 128
        $nw = [int](0 -ne ($mask -band 1))
        $ne = [int](0 -ne ($mask -band 2))
        $se = [int](0 -ne ($mask -band 4))
        $sw = [int](0 -ne ($mask -band 8))
        $edges = @(
            @{ States = $vertical; Key = "$nw$sw"; X = $x; Y = $y; DX = 0; DY = 1 }
            @{ States = $vertical; Key = "$ne$se"; X = $x + 127; Y = $y; DX = 0; DY = 1 }
            @{ States = $horizontal; Key = "$nw$ne"; X = $x; Y = $y; DX = 1; DY = 0 }
            @{ States = $horizontal; Key = "$sw$se"; X = $x; Y = $y + 127; DX = 1; DY = 0 }
        )
        foreach ($edge in $edges) {
            $pixels = foreach ($i in 0..127) {
                $atlas.GetPixel(($edge.X + $i * $edge.DX),($edge.Y + $i * $edge.DY)).ToArgb()
            }
            $signature = $pixels -join ','
            if ($edge.States.ContainsKey($edge.Key) -and $edge.States[$edge.Key] -ne $signature) {
                throw "Atlas edge mismatch: mask $mask, edge state $($edge.Key)"
            }
            $edge.States[$edge.Key] = $signature
        }
    }
} finally { $atlas.Dispose() }

$slime = Open-Image 'public/assets/atlases/forest_slime_idle.png'
try {
    $shapes = [Collections.Generic.HashSet[string]]::new()
    foreach ($frame in 0..3) {
        $left = $frame * 128
        $bottom = -1
        $rowWidths = foreach ($y in 0..127) {
            $count = 0
            foreach ($x in 0..127) {
                if ($slime.GetPixel(($left+$x),$y).A -ge 12) {
                    if ($x -in @(0,127) -or $y -in @(0,127)) { throw "Clipped frame $frame" }
                    $count++
                    $bottom = $y
                }
            }
            $count
        }
        if ($bottom -notin @(106,107,108)) { throw "Idle frame $frame drifted off origin: $bottom" }
        if (!$shapes.Add(($rowWidths -join ','))) { throw "Duplicate idle frame $frame" }
    }
} finally { $slime.Dispose() }
'Forest pilot pixels OK: 2 materials, 16 compatible masks, 4 distinct aligned frames.'

$atlasJson = Get-Content (Join-Path $root 'public/assets/atlases/forest_pilot.json') -Raw | ConvertFrom-Json
$atlas = Open-Image 'public/assets/atlases/forest_pilot.png'
try {
    foreach ($entry in $atlasJson.frames.PSObject.Properties) {
        $frame = $entry.Value
        $right = $frame.x + $frame.width - 1
        $bottom = $frame.y + $frame.height - 1
        $visible = 0
        for ($y = $frame.y; $y -le $bottom; $y++) {
            for ($x = $frame.x; $x -le $right; $x++) {
                if ($atlas.GetPixel($x, $y).A -ge 12) {
                    if ($x -in @($frame.x,$right) -or $y -in @($frame.y,$bottom)) {
                        throw "Sprite clipped by its atlas frame: $($entry.Name)"
                    }
                    $visible++
                }
            }
        }
        if ($visible -eq 0) { throw "Empty atlas frame: $($entry.Name)" }
    }
} finally { $atlas.Dispose() }
'Forest atlas pixels OK: 5 visible frames with transparent margins.'
