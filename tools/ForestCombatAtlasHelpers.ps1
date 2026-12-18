function Build-ForestCombatAtlas($kind,$definitions,$sync,$aliases=@{},$columns=16,$group='enemy') {
    $assetId="forest_${group}_$kind"
    $atlasDir='public/assets/atlases'
    $previous="${assetId}_locomotion_v01"
    $id="${assetId}_v02"
    $old=Get-Content -LiteralPath (Resolve-Project "$atlasDir/$previous.json") -Raw | ConvertFrom-Json -AsHashtable
    $cell=$old.frameWidth
    $original=Open-Image "assets/processed/enemies/forest/$previous.png"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $carriedFrom=[Collections.Generic.List[int]]::new()
    $carriedTo=[Collections.Generic.List[int]]::new()
    $clips=[ordered]@{}
    try {
        foreach($direction in $old.directions) {
            $lower=$direction.ToLowerInvariant()
            $dx=@{N=0;E=1;S=0;W=-1}[$direction]
            $dy=@{N=-1;E=0;S=1;W=0}[$direction]
            $seeds=@()
            foreach($name in 'idle','walk') {
                $key="${name}_$lower"
                $prior=$old.clips[$key]
                $start=$frames.Count
                foreach($index in $prior.frames) {
                    $x=($index % $old.columns)*$cell
                    $y=[int][Math]::Floor($index/$old.columns)*$cell
                    $carriedFrom.Add($index)
                    $carriedTo.Add($frames.Count)
                    $frames.Add($original.Clone([Drawing.Rectangle]::new($x,$y,$cell,$cell),$original.PixelFormat))
                }
                $poseOffset=if($name -eq 'walk'){2}else{0}
                $seeds+= $frames[$start+$poseOffset]
                $events=@(foreach($event in $prior.events) {
                    @{offset=$event.offset;frame=$start+$event.offset;event=$event.event}
                })
                $clips[$key]=Clip $name $direction $prior.fps $true ($start..($frames.Count-1)) $events
            }
            foreach($name in $definitions.Keys) {
                $def=$definitions[$name]
                $start=$frames.Count
                foreach($step in $def.steps) {
                    $frames.Add([ForestWoodlandRaster]::CombatFrame($seeds[$step[0]],$step[1],$step[2],
                        ($step[3]*$dx),($step[4]+$step[3]*$dy),($step[5]*$dx),$step[6],$step[7]))
                }
                $events=@(foreach($offset in $def.markers.Keys | Sort-Object) {
                    @{offset=$offset;frame=$start+$offset;event=$def.markers[$offset]}
                })
                $clips["${name}_$lower"]=Clip $name $direction $def.fps $false ($start..($frames.Count-1)) $events
            }
            foreach($alias in $aliases.Keys) {
                $base=$clips["$($aliases[$alias])_$lower"]
                $clips["${alias}_$lower"]=Clip $alias $direction $base.fps $base.loop $base.frames $base.events
            }
        }
        $dense=Resolve-Project "assets/processed/enemies/forest/$id.png"
        $export=Resolve-Project "$atlasDir/$id.png"
        if($cell -eq 256) {
            [ForestCombatRaster]::PackEffect($frames.ToArray(),$columns,$dense,$export,$true)
        } else {
            [ForestRaster]::Pack($frames.ToArray(),$columns,$dense,$export,$false,$true)
        }
        $working=[Drawing.Bitmap]::new($dense)
        $atlas=[Drawing.Bitmap]::new($export)
        try {
            if($cell -eq 128) { [ForestRaster]::VerifySprites($working,$atlas,$frames.Count,$columns) }
            [ForestRaster]::VerifyCarriedSprites($original,$old.columns,$working,$columns,$carriedFrom.ToArray(),$carriedTo.ToArray(),$cell)
        } finally { $working.Dispose(); $atlas.Dispose() }
        $meta=Atlas-Meta $id $assetId $columns $cell $frames.Count $old.pivot $clips
        $meta.directions=$old.directions
        $meta.directionSource=$old.directionSource
        foreach($key in 'locomotion','donorAtlas','sourcePoseSheet') {
            if($old.Contains($key)) { $meta[$key]=$old[$key] }
        }
        $includes=@('idle','walk')+@($definitions.Keys)+@($aliases.Keys)
        $meta.productionScope=@{stage='combat';included=$includes;pending=@()}
        $meta.sync=$sync
        Write-Json "$atlasDir/$id.json" $meta
        $meta
    } finally {
        foreach($frame in $frames) { $frame.Dispose() }
        $original.Dispose()
    }
}

