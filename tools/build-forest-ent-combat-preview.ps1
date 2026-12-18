$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

$atlasDir='public/assets/atlases'
$index=Get-Content -LiteralPath (Resolve-Project "$atlasDir/forest_boss_ancient_ent_combat_v01.json") -Raw |
    ConvertFrom-Json -AsHashtable
$art=[Drawing.Bitmap]::new(1090,845)
$graphics=[Drawing.Graphics]::FromImage($art)
$graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$font=[Drawing.Font]::new('Segoe UI',11)
$titles=[ordered]@{
    roots='Корни';arm_slam='Удар руками';wood_spikes='Деревянные шипы';falling_branches='Падение ветвей'
}

function Read-Meta($file) {
    Get-Content -LiteralPath (Resolve-Project "$atlasDir/$file") -Raw | ConvertFrom-Json -AsHashtable
}

try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    $headers=[ordered]@{18='Древний энт';242='Подготовка';379='Действие';518='Возврат';641='Предупреждение';851='Эффект'}
    foreach($x in $headers.Keys) {
        $graphics.DrawString($headers[$x],$font,[Drawing.Brushes]::White,$x,14)
    }
    $y=151
    foreach($attack in $titles.Keys) {
        $entry=$index.attacks[$attack]
        $actorMeta=Read-Meta $index.pages[$entry.actorPage].metadata
        $effectMeta=Read-Meta $entry.effects
        $warningMeta=Read-Meta $entry.telegraph
        $actor=Open-Image "$atlasDir/$($actorMeta.image)"
        $effect=Open-Image "$atlasDir/$($effectMeta.image)"
        $warning=Open-Image "$atlasDir/$($warningMeta.image)"
        try {
            $graphics.DrawString($titles[$attack],$font,[Drawing.Brushes]::White,18,($y-55))
            Draw-PreviewFrame $graphics $actor $actorMeta $actorMeta.clips["${attack}_windup_s"].frames[5] 278 $y .29
            Draw-PreviewFrame $graphics $actor $actorMeta $actorMeta.clips["${attack}_s"].frames[2] 417 $y .29
            Draw-PreviewFrame $graphics $actor $actorMeta $actorMeta.clips["${attack}_recovery_s"].frames[1] 550 $y .29
            Draw-PreviewFrame $graphics $warning $warningMeta $warningMeta.clips.fill_or_pulse.frames[3] 695 ($y-43) .50
            $x=802
            foreach($clip in $effectMeta.clips.Values) {
                Draw-PreviewFrame $graphics $effect $effectMeta $clip.frames[2] $x ($y-43) .43
                $x+=103
            }
        } finally { $actor.Dispose(); $effect.Dispose(); $warning.Dispose() }
        $y+=139
    }
    $reactionMeta=Read-Meta $index.pages.reactions.metadata
    $reaction=Open-Image "$atlasDir/$($reactionMeta.image)"
    try {
        $graphics.DrawString('Урон и гибель',$font,[Drawing.Brushes]::White,18,700)
        $hit=$reactionMeta.clips.hit_s.frames
        $death=$reactionMeta.clips.death_s.frames
        Draw-PreviewFrame $graphics $reaction $reactionMeta $hit[0] 278 803 .29
        Draw-PreviewFrame $graphics $reaction $reactionMeta $hit[2] 417 803 .29
        Draw-PreviewFrame $graphics $reaction $reactionMeta $death[2] 550 803 .29
        Draw-PreviewFrame $graphics $reaction $reactionMeta $death[4] 695 803 .29
        Draw-PreviewFrame $graphics $reaction $reactionMeta $death[7] 836 803 .29
    } finally { $reaction.Dispose() }
    $art.Save((Resolve-Project 'assets/previews/forest_ent_combat_contact_v01.png'),[Drawing.Imaging.ImageFormat]::Png)
} finally { $font.Dispose(); $graphics.Dispose(); $art.Dispose() }
