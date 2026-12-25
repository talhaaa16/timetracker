// =============================================================================
// Background characters: Dragon, Phoenix, Spirit Wolf, Koi Fish, Owl, Kitsune
// Silent, visual-only, theme/custom-color matched, lazy-mounted (0% CPU when idle).
// =============================================================================

const TT_CHARACTER_SVGS = {
    dragon: `<svg viewBox="0 0 500 280" xmlns="http://www.w3.org/2000/svg">
        <g class="dg-wing-back">
            <path class="dg-fill-wing-back" d="M222 138 L184 48 L174 34 L162 46 C130 28 96 24 68 36 C90 54 102 74 98 98 C118 90 136 96 146 116 C162 108 180 112 194 128 C204 126 214 130 222 138 Z"/>
            <path class="dg-rib" d="M222 138 L178 44 M178 44 L76 38 M178 44 L104 94 M178 44 L146 114 M178 44 L194 126"/>
            <path class="dg-horn" d="M178 44 L182 26 L168 38 Z"/>
        </g>
        <g class="dg-tail">
            <path class="dg-fill-body" d="M190 154 C154 166 118 192 80 186 C56 182 38 166 24 152 C34 172 52 192 78 198 C118 206 156 182 196 168 Z"/>
            <path class="dg-spine" d="M32 156 L8 142 L20 166 L10 182 L36 170 Z"/>
            <path class="dg-spine" d="M168 160 L162 146 L178 154 Z M138 174 L132 160 L148 168 Z M106 184 L102 170 L116 179 Z M74 185 L72 172 L84 181 Z M48 174 L48 162 L58 172 Z"/>
        </g>
        <path class="dg-fill-body" d="M184 152 C204 134 236 128 268 130 C292 130 310 122 326 108 L322 128 C306 146 286 158 262 166 C238 174 212 174 186 166 Z"/>
        <path class="dg-fill-belly" d="M206 168 C216 158 228 156 238 156 M228 170 C238 158 250 154 262 154 M252 166 C262 154 272 148 284 146 M274 158 C284 146 294 138 304 134 M296 146 C306 134 314 126 320 120"/>
        <path class="dg-fill-body" d="M204 164 L188 192 L198 198 L206 190 L212 198 L218 190 L226 174 L224 162 Z"/>
        <path class="dg-fill-body" d="M258 162 L266 188 L274 196 L278 188 L286 194 L288 186 L280 172 L274 156 Z"/>
        <path class="dg-spine" d="M206 138 L202 122 L218 132 Z M234 131 L234 114 L248 128 Z M262 130 L264 112 L276 126 Z M288 126 L292 108 L302 122 Z M308 118 L314 100 L322 112 Z"/>
        <g class="dg-head">
            <path class="dg-horn" d="M338 90 L294 48 L322 94 Z"/>
            <path class="dg-horn" d="M348 88 L316 42 L334 90 Z"/>
            <path class="dg-horn" d="M332 102 L308 86 L326 108 Z"/>
            <path class="dg-horn" d="M342 116 L320 132 L338 122 Z"/>
            <path class="dg-horn" d="M402 88 L412 76 L408 91 Z"/>
            <path class="dg-fill-body" d="M312 116 C328 92 346 80 370 80 L408 88 L414 82 L414 94 L394 100 L364 104 L328 120 Z"/>
            <path class="dg-fang" d="M396 98 L398 108 L402 97 Z M384 100 L386 108 L389 99 Z M372 101 L374 107 L377 101 Z"/>
            <ellipse class="dg-nostril" cx="402" cy="91" rx="2.6" ry="1.4"/>
            <circle class="dg-eye-halo" cx="372" cy="91" r="8"/>
            <path class="dg-eye" d="M364 91 L372 86 L379 91 L372 95 Z"/>
            <g class="dg-jaw">
                <path class="dg-fill-body" d="M364 104 L402 107 L408 113 L398 118 L358 115 Z"/>
                <path class="dg-horn" d="M368 115 L362 126 L374 117 Z"/>
                <path class="dg-fang" d="M394 108 L396 101 L399 108 Z M382 107 L384 101 L386 107 Z M372 106 L374 101 L376 106 Z"/>
            </g>
            <g class="dg-breath">
                <path class="dg-breath-outer" d="M0 0 C28 -26 70 -44 128 -36 C100 -16 112 2 138 14 C94 26 42 22 0 6 Z"/>
                <path class="dg-breath-mid" d="M0 0 C22 -18 56 -28 98 -22 C78 -6 86 4 104 12 C68 18 30 14 0 4 Z"/>
                <path class="dg-breath-core" d="M0 0 C14 -9 34 -14 58 -9 C48 0 50 5 58 8 C34 10 18 7 0 3 Z"/>
                <circle class="dg-ring dg-ring-1" cx="4" cy="2" r="26"/>
                <circle class="dg-ring dg-ring-2" cx="4" cy="2" r="26"/>
                <circle class="dg-ring dg-ring-3" cx="4" cy="2" r="26"/>
                <circle class="dg-spark" cx="10" cy="0" r="3.1" style="--sx:122px;--sy:-56px"/>
                <circle class="dg-spark" cx="12" cy="2" r="2.4" style="--sx:152px;--sy:-22px"/>
                <circle class="dg-spark" cx="8" cy="4" r="2.8" style="--sx:138px;--sy:18px"/>
                <circle class="dg-spark" cx="10" cy="-2" r="2.1" style="--sx:98px;--sy:-74px"/>
                <circle class="dg-spark" cx="14" cy="5" r="2.2" style="--sx:106px;--sy:44px"/>
                <circle class="dg-spark" cx="8" cy="0" r="1.9" style="--sx:168px;--sy:-40px"/>
                <circle class="dg-spark" cx="10" cy="2" r="2.6" style="--sx:86px;--sy:-32px"/>
                <circle class="dg-spark" cx="12" cy="0" r="1.8" style="--sx:158px;--sy:6px"/>
                <circle class="dg-spark" cx="6" cy="-4" r="2.3" style="--sx:116px;--sy:-68px"/>
                <circle class="dg-spark" cx="10" cy="6" r="1.7" style="--sx:132px;--sy:36px"/>
                <circle class="dg-spark" cx="14" cy="-2" r="2.5" style="--sx:178px;--sy:-12px"/>
                <circle class="dg-spark" cx="8" cy="2" r="1.6" style="--sx:72px;--sy:26px"/>
                <circle class="dg-spark" cx="10" cy="-2" r="2.0" style="--sx:144px;--sy:-54px"/>
                <circle class="dg-spark" cx="12" cy="4" r="1.8" style="--sx:94px;--sy:10px"/>
            </g>
        </g>
        <g class="dg-wing-front">
            <path class="dg-fill-wing" d="M236 146 L176 42 L166 28 L152 40 C118 18 78 16 42 32 C68 50 82 74 78 102 C100 92 122 98 134 122 C154 112 178 118 194 140 C208 132 224 136 236 146 Z"/>
            <path class="dg-rib" d="M236 146 L170 36 M170 36 L48 34 M170 36 L82 98 M170 36 L134 120 M170 36 L194 138"/>
            <path class="dg-horn" d="M170 36 L174 16 L158 30 Z"/>
            <path class="dg-horn" d="M114 26 L108 16 L106 28 Z"/>
        </g>
    </svg>`,

    phoenix: `<svg viewBox="0 0 500 280" xmlns="http://www.w3.org/2000/svg">
        <!-- Flowing tail ribbons -->
        <g class="ph-tail">
            <path class="dg-rib" d="M244 162 C226 198 188 216 172 248 M250 164 C248 206 236 228 248 262 M256 162 C276 198 312 216 326 248"/>
            <path class="dg-spine" d="M172 240 L162 252 L176 262 L182 246 Z M248 250 L238 262 L248 274 L258 262 Z M326 240 L318 246 L324 262 L338 252 Z"/>
        </g>
        <!-- Left feathered wing -->
        <g class="ph-wing-l">
            <path class="dg-fill-wing" d="M242 134 C204 82 142 36 42 26 C64 46 80 60 88 70 C62 66 44 68 32 76 C60 88 86 96 108 104 C84 104 68 110 56 120 C90 124 126 126 156 130 C134 138 118 148 108 162 C154 156 202 150 242 148 Z"/>
            <path class="dg-rib" d="M242 134 C194 92 128 54 52 32 M238 138 C186 108 124 88 46 78 M234 142 C188 128 136 120 74 118 M230 146 C194 144 156 146 122 154"/>
        </g>
        <!-- Right feathered wing -->
        <g class="ph-wing-r">
            <path class="dg-fill-wing" d="M258 134 C296 82 358 36 458 26 C436 46 420 60 412 70 C438 66 456 68 468 76 C440 88 414 96 392 104 C416 104 432 110 444 120 C410 124 374 126 344 130 C366 138 382 148 392 162 C346 156 298 150 258 148 Z"/>
            <path class="dg-rib" d="M258 134 C306 92 372 54 448 32 M262 138 C314 108 376 88 454 78 M266 142 C312 128 364 120 426 118 M270 146 C306 144 344 146 378 154"/>
        </g>
        <!-- Body, neck, crown crest & glowing eyes -->
        <path class="dg-fill-body" d="M250 76 C262 84 268 106 268 134 C268 156 260 170 250 176 C240 170 232 156 232 134 C232 106 238 84 250 76 Z"/>
        <path class="dg-spine" d="M250 78 L234 52 L245 70 L250 42 L255 70 L266 52 Z"/>
        <path class="dg-horn" d="M244 82 L250 68 L256 82 L250 88 Z"/>
        <path class="dg-fill-belly" d="M242 120 Q250 128 258 120 M240 136 Q250 144 260 136 M242 152 Q250 158 258 152"/>
        <circle class="dg-eye-halo" cx="243" cy="84" r="5"/>
        <circle class="dg-eye-halo" cx="257" cy="84" r="5"/>
        <circle class="dg-eye" cx="243" cy="84" r="2.2"/>
        <circle class="dg-eye" cx="257" cy="84" r="2.2"/>
        <!-- Radiant burst rings & feather embers -->
        <circle class="dg-ring dg-ring-1" cx="250" cy="126" r="34"/>
        <circle class="dg-ring dg-ring-2" cx="250" cy="126" r="34"/>
        <circle class="dg-ring dg-ring-3" cx="250" cy="126" r="34"/>
        <circle class="dg-spark" cx="250" cy="116" r="3.2" style="--sx:-130px;--sy:-74px"/>
        <circle class="dg-spark" cx="250" cy="116" r="2.6" style="--sx:136px;--sy:-70px"/>
        <circle class="dg-spark" cx="250" cy="126" r="2.8" style="--sx:-164px;--sy:-12px"/>
        <circle class="dg-spark" cx="250" cy="126" r="2.4" style="--sx:168px;--sy:-16px"/>
        <circle class="dg-spark" cx="250" cy="140" r="2.2" style="--sx:-112px;--sy:54px"/>
        <circle class="dg-spark" cx="250" cy="140" r="2.2" style="--sx:118px;--sy:58px"/>
        <circle class="dg-spark" cx="250" cy="96" r="2.5" style="--sx:-64px;--sy:-96px"/>
        <circle class="dg-spark" cx="250" cy="96" r="2.5" style="--sx:66px;--sy:-92px"/>
        <circle class="dg-spark" cx="250" cy="124" r="2.0" style="--sx:-188px;--sy:-46px"/>
        <circle class="dg-spark" cx="250" cy="124" r="2.0" style="--sx:186px;--sy:-42px"/>
        <circle class="dg-spark" cx="250" cy="158" r="2.6" style="--sx:-46px;--sy:86px"/>
        <circle class="dg-spark" cx="250" cy="158" r="2.6" style="--sx:48px;--sy:88px"/>
        <circle class="dg-spark" cx="250" cy="108" r="1.9" style="--sx:0px;--sy:-110px"/>
        <circle class="dg-spark" cx="250" cy="146" r="1.8" style="--sx:0px;--sy:92px"/>
    </svg>`,

    wolf: `<svg viewBox="0 0 480 300" xmlns="http://www.w3.org/2000/svg">
        <!-- Crescent moon in upper sky -->
        <path class="dg-moon" d="M366 36 A40 40 0 1 0 398 102 A32 32 0 1 1 366 36 Z"/>
        <!-- Misty cliff ridge -->
        <path class="dg-fill-wing-back" d="M64 268 L138 228 L184 218 L242 232 L292 252 L344 268 Z"/>
        <!-- Muscular wolf torso & legs -->
        <path class="dg-fill-body" d="M128 242 C136 206 156 178 188 164 C202 150 220 138 244 132 L264 156 C272 174 266 196 254 214 L268 248 L246 250 L236 218 C218 224 198 224 182 216 L168 250 L146 248 L156 218 L142 242 Z"/>
        <!-- Thick layered neck mane / fur ruff -->
        <path class="dg-fill-body" d="M196 154 L178 164 L194 172 L180 186 L202 190 L194 206 L220 198 L234 214 L244 192 L262 194 L256 170 L272 162 L248 134 Z"/>
        <!-- Bushy wolf tail -->
        <path class="dg-fill-body" d="M136 214 C106 216 84 228 68 248 C90 250 116 244 138 226 Z"/>
        <!-- Articulated howling head -->
        <g class="wf-head">
            <!-- Alert pointed ears -->
            <path class="dg-fill-body" d="M240 100 L232 64 L256 90 Z"/>
            <path class="dg-fill-body" d="M254 96 L262 60 L272 96 Z"/>
            <!-- Skull & long snout -->
            <path class="dg-fill-body" d="M226 136 C230 112 242 94 264 90 L306 94 L314 90 L312 102 L292 108 L268 112 L252 140 Z"/>
            <!-- Glowing wolf eye -->
            <circle class="dg-eye-halo" cx="268" cy="100" r="6"/>
            <path class="dg-eye" d="M262 100 L269 96 L274 100 L268 103 Z"/>
            <!-- Hinged jaw opening during howl -->
            <g class="wf-jaw">
                <path class="dg-fill-body" d="M270 110 L304 112 L308 118 L296 122 L266 118 Z"/>
                <path class="dg-fang" d="M298 113 L300 108 L302 113 Z"/>
            </g>
            <!-- Expanding visual howl ripple arcs -->
            <path class="dg-arc dg-arc-1" d="M324 80 Q342 100 324 120"/>
            <path class="dg-arc dg-arc-2" d="M338 66 Q366 100 338 134"/>
            <path class="dg-arc dg-arc-3" d="M352 50 Q392 100 352 150"/>
        </g>
        <!-- Drifting star / mist sparks -->
        <circle class="dg-spark" cx="320" cy="96" r="2.6" style="--sx:94px;--sy:-60px"/>
        <circle class="dg-spark" cx="326" cy="104" r="2.2" style="--sx:122px;--sy:-32px"/>
        <circle class="dg-spark" cx="318" cy="90" r="2.0" style="--sx:72px;--sy:-76px"/>
        <circle class="dg-spark" cx="332" cy="108" r="1.9" style="--sx:116px;--sy:10px"/>
        <circle class="dg-spark" cx="312" cy="84" r="2.3" style="--sx:42px;--sy:-66px"/>
        <circle class="dg-spark" cx="340" cy="98" r="1.7" style="--sx:118px;--sy:-52px"/>
        <circle class="dg-spark" cx="196" cy="184" r="2.0" style="--sx:-54px;--sy:-42px"/>
        <circle class="dg-spark" cx="220" cy="176" r="1.8" style="--sx:-38px;--sy:-64px"/>
        <circle class="dg-spark" cx="362" cy="70" r="2.4" style="--sx:52px;--sy:-36px"/>
        <circle class="dg-spark" cx="388" cy="84" r="1.6" style="--sx:48px;--sy:24px"/>
        <circle class="dg-spark" cx="288" cy="78" r="2.0" style="--sx:18px;--sy:-58px"/>
        <circle class="dg-spark" cx="170" cy="204" r="1.7" style="--sx:-66px;--sy:-20px"/>
    </svg>`,

    koi: `<svg viewBox="0 0 460 260" xmlns="http://www.w3.org/2000/svg">
        <!-- Expanding water ripple rings -->
        <circle class="dg-ring dg-ring-1" cx="224" cy="132" r="46"/>
        <circle class="dg-ring dg-ring-2" cx="224" cy="132" r="46"/>
        <!-- Flowing pectoral fins -->
        <g class="ki-fin-top">
            <path class="dg-fill-wing" d="M258 108 C242 64 204 44 176 50 C190 74 208 94 234 110 Z"/>
            <path class="dg-rib" d="M254 106 C234 78 212 60 186 56 M248 108 C228 88 210 76 192 72"/>
        </g>
        <g class="ki-fin-bot">
            <path class="dg-fill-wing" d="M258 156 C242 200 204 220 176 214 C190 190 208 170 234 154 Z"/>
            <path class="dg-rib" d="M254 158 C234 186 212 204 186 208 M248 156 C228 176 210 188 192 192"/>
        </g>
        <!-- Graceful fan tail fin -->
        <g class="ki-tail">
            <path class="dg-fill-wing" d="M150 132 C120 112 86 92 52 96 C68 114 78 124 84 132 C78 140 68 150 52 168 C86 172 120 152 150 132 Z"/>
            <path class="dg-rib" d="M148 132 C118 118 90 108 62 104 M148 132 C118 146 90 156 62 160 M148 132 L88 132"/>
        </g>
        <!-- Sculpted Koi body -->
        <path class="dg-fill-body" d="M358 132 C340 104 294 92 246 98 C202 104 170 116 144 132 C170 148 202 160 246 166 C294 172 340 160 358 132 Z"/>
        <!-- Iconic Koi accent patches -->
        <path class="dg-patch" d="M332 120 C316 108 292 106 276 114 C282 128 298 134 318 130 C328 128 334 125 332 120 Z"/>
        <path class="dg-patch" d="M254 114 C236 106 216 110 202 122 C214 138 238 144 256 132 Z"/>
        <path class="dg-patch" d="M210 148 C196 142 180 140 166 134 C178 152 198 160 218 158 Z"/>
        <!-- Delicate flowing dorsal line -->
        <path class="dg-rib" d="M306 132 C272 128 236 128 192 132"/>
        <!-- Whiskers / barbels -->
        <path class="dg-rib" d="M356 124 C372 114 388 112 400 118 M356 140 C372 150 388 152 400 146"/>
        <!-- Bright eyes -->
        <circle class="dg-eye-halo" cx="326" cy="116" r="5"/>
        <circle class="dg-eye-halo" cx="326" cy="148" r="5"/>
        <circle class="dg-eye" cx="326" cy="116" r="2.2"/>
        <circle class="dg-eye" cx="326" cy="148" r="2.2"/>
        <!-- Rising translucent bubbles -->
        <circle class="dg-bubble" cx="122" cy="112" r="4"/>
        <circle class="dg-bubble" cx="98" cy="148" r="3"/>
        <circle class="dg-bubble" cx="148" cy="96" r="5"/>
        <circle class="dg-bubble" cx="164" cy="168" r="3.5"/>
        <circle class="dg-bubble" cx="84" cy="126" r="2.5"/>
        <circle class="dg-bubble" cx="272" cy="86" r="3.5"/>
        <circle class="dg-bubble" cx="304" cy="176" r="3"/>
        <circle class="dg-bubble" cx="192" cy="84" r="2.8"/>
    </svg>`,

    owl: `<svg viewBox="0 0 460 280" xmlns="http://www.w3.org/2000/svg">
        <!-- Broad silent feathered left wing -->
        <g class="ow-wing-l">
            <path class="dg-fill-wing" d="M214 128 C172 72 116 40 24 44 C42 62 56 76 62 84 C40 84 26 90 18 98 C44 106 70 112 94 116 C68 122 50 130 38 142 C72 146 106 146 138 144 C118 156 106 168 100 180 C142 172 182 162 214 150 Z"/>
            <path class="dg-rib" d="M212 128 C166 86 104 60 36 52 M208 134 C160 106 98 92 34 94 M206 140 C162 128 112 126 56 134 M204 146 C172 148 140 156 112 170"/>
        </g>
        <!-- Broad silent feathered right wing -->
        <g class="ow-wing-r">
            <path class="dg-fill-wing" d="M246 128 C288 72 344 40 436 44 C418 62 404 76 398 84 C420 84 434 90 442 98 C416 106 390 112 366 116 C392 122 410 130 422 142 C388 146 354 146 322 144 C342 156 354 168 360 180 C318 172 278 162 246 150 Z"/>
            <path class="dg-rib" d="M248 128 C294 86 356 60 424 52 M252 134 C300 106 362 92 426 94 M254 140 C298 128 348 126 404 134 M256 146 C288 148 320 156 348 170"/>
        </g>
        <!-- Fanned tail feathers -->
        <path class="dg-fill-wing-back" d="M206 168 L188 214 L214 206 L230 220 L246 206 L272 214 L254 168 Z"/>
        <!-- Owl torso & chest feather arcs -->
        <path class="dg-fill-body" d="M230 84 C250 84 264 108 262 142 C260 166 248 182 230 184 C212 182 200 166 198 142 C196 108 210 84 230 84 Z"/>
        <path class="dg-fill-belly" d="M214 130 Q230 138 246 130 M212 146 Q230 154 248 146 M216 162 Q230 168 244 162"/>
        <!-- Ear tufts & facial disc -->
        <path class="dg-fill-body" d="M206 94 L196 66 L220 86 Z M254 94 L264 66 L240 86 Z"/>
        <!-- Twin hypnotic glowing eyes & sharp beak -->
        <circle class="dg-eye-halo" cx="218" cy="106" r="8"/>
        <circle class="dg-eye-halo" cx="242" cy="106" r="8"/>
        <circle class="dg-eye" cx="218" cy="106" r="3.4"/>
        <circle class="dg-eye" cx="242" cy="106" r="3.4"/>
        <path class="dg-horn" d="M226 112 L230 124 L234 112 Z"/>
        <!-- Tucked talons -->
        <path class="dg-horn" d="M216 178 L210 192 L218 188 L220 194 L224 180 Z M244 178 L250 192 L242 188 L240 194 L236 180 Z"/>
        <!-- Soft ripple pulse rings & drifting feather motes -->
        <circle class="dg-ring dg-ring-1" cx="230" cy="116" r="38"/>
        <circle class="dg-ring dg-ring-2" cx="230" cy="116" r="38"/>
        <circle class="dg-spark" cx="142" cy="128" r="2.2" style="--sx:-64px;--sy:38px"/>
        <circle class="dg-spark" cx="318" cy="128" r="2.2" style="--sx:64px;--sy:38px"/>
        <circle class="dg-spark" cx="168" cy="96" r="1.9" style="--sx:-48px;--sy:-42px"/>
        <circle class="dg-spark" cx="292" cy="96" r="1.9" style="--sx:48px;--sy:-42px"/>
        <circle class="dg-spark" cx="230" cy="196" r="2.0" style="--sx:-18px;--sy:54px"/>
        <circle class="dg-spark" cx="230" cy="196" r="2.0" style="--sx:20px;--sy:52px"/>
        <circle class="dg-spark" cx="98" cy="152" r="1.8" style="--sx:-52px;--sy:24px"/>
        <circle class="dg-spark" cx="362" cy="152" r="1.8" style="--sx:52px;--sy:24px"/>
    </svg>`,

    kitsune: `<svg viewBox="0 0 500 280" xmlns="http://www.w3.org/2000/svg">
        <!-- 5 sweeping glowing spirit tails -->
        <g class="kt-tails">
            <g class="kt-tail-a">
                <path class="dg-fill-wing" d="M182 150 C138 112 94 74 42 56 C52 84 68 106 94 126 C126 144 156 150 182 150 Z"/>
                <path class="dg-spine" d="M42 56 C56 64 70 74 78 88 C62 84 50 74 42 56 Z"/>
                <path class="dg-fill-wing" d="M182 150 C132 136 82 126 24 134 C46 152 72 162 106 164 C138 164 162 158 182 150 Z"/>
                <path class="dg-spine" d="M24 134 C42 134 58 138 72 146 C54 152 38 148 24 134 Z"/>
            </g>
            <g class="kt-tail-b">
                <path class="dg-fill-wing-back" d="M182 150 C142 96 112 52 82 22 C86 52 96 80 118 108 C142 132 164 144 182 150 Z"/>
                <path class="dg-spine" d="M82 22 C96 34 106 48 108 62 C94 52 86 38 82 22 Z"/>
                <path class="dg-fill-wing" d="M182 150 C138 168 94 190 48 220 C76 218 106 206 134 188 C156 174 170 162 182 150 Z"/>
                <path class="dg-spine" d="M48 220 C62 208 78 198 94 196 C82 210 66 218 48 220 Z"/>
                <path class="dg-fill-wing-back" d="M182 150 C152 186 126 220 96 248 C122 238 148 218 168 192 C178 176 182 162 182 150 Z"/>
            </g>
        </g>
        <!-- Sleek leaping spirit fox body & limbs -->
        <path class="dg-fill-body" d="M180 144 C204 128 240 120 276 124 C302 126 322 114 338 100 L338 122 C318 142 292 156 262 162 C232 166 204 164 180 156 Z"/>
        <path class="dg-fill-body" d="M196 154 L166 190 L176 196 L192 178 L212 160 Z M276 152 L310 182 L322 178 L302 156 L292 146 Z M296 144 L336 160 L342 152 L316 138 Z"/>
        <!-- Fox neck ruff -->
        <path class="dg-fill-belly" d="M294 128 Q304 140 318 134 M308 118 Q318 128 330 122"/>
        <!-- Slender fox head & tall pointed ears -->
        <path class="dg-fill-body" d="M326 106 L326 68 L344 94 Z M340 98 L354 62 L358 100 Z"/>
        <path class="dg-fill-body" d="M322 108 C334 94 352 90 370 96 L400 108 L374 120 L342 122 Z"/>
        <circle class="dg-eye-halo" cx="358" cy="106" r="6"/>
        <path class="dg-eye" d="M352 106 L359 102 L364 106 L358 109 Z"/>
        <!-- Soft pulse rings -->
        <circle class="dg-ring dg-ring-1" cx="300" cy="128" r="44"/>
        <circle class="dg-ring dg-ring-2" cx="300" cy="128" r="44"/>
        <!-- Floating spirit wisps / orbs -->
        <circle class="dg-wisp" cx="122" cy="84" r="5" style="--wx:-28px;--wy:-34px"/>
        <circle class="dg-wisp" cx="84" cy="168" r="4" style="--wx:-36px;--sy:18px;--wy:18px"/>
        <circle class="dg-wisp" cx="228" cy="88" r="4.5" style="--wx:14px;--wy:-42px"/>
        <circle class="dg-wisp" cx="294" cy="76" r="3.8" style="--wx:34px;--wy:-36px"/>
        <circle class="dg-wisp" cx="388" cy="78" r="5" style="--wx:44px;--wy:-24px"/>
        <circle class="dg-wisp" cx="412" cy="146" r="4" style="--wx:36px;--wy:26px"/>
        <circle class="dg-wisp" cx="268" cy="196" r="4.2" style="--wx:-18px;--wy:34px"/>
        <circle class="dg-wisp" cx="152" cy="216" r="3.6" style="--wx:-28px;--wy:28px"/>
        <circle class="dg-wisp" cx="344" cy="190" r="3.8" style="--wx:28px;--wy:32px"/>
        <circle class="dg-wisp" cx="62" cy="118" r="3.4" style="--wx:-34px;--wy:-18px"/>
    </svg>`
};

const TT_CHARACTERS = [
    {
        id: 'off',
        name: 'Off',
        desc: 'Disabled',
        icon: `<svg viewBox="0 0 40 30"><path d="M13 8 L27 22 M27 8 L13 22" stroke="rgba(255,255,255,.32)" stroke-width="2" stroke-linecap="round"/></svg>`,
        styles: []
    },
    {
        id: 'dragon',
        name: 'Dragon',
        desc: 'Flies in, roars visually with flame & shockwaves.',
        defaultStyle: 'swoop',
        icon: `<svg viewBox="0 0 40 30"><path class="ct-body" d="M4 20 C10 20 14 16 18 14 L12 6 C8 5 6 7 5 10 C8 11 9 13 9 16 L14 16 L26 12 L32 11 L29 15 L32 17 L24 18 L14 20 Z"/><circle class="ct-accent" cx="26" cy="13" r="1.4"/><path class="ct-line" d="M33 14 Q37 14 38 11"/></svg>`,
        styles: [
            { id: 'swoop', label: 'Fly & roar', cls: '', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M6 28 C14 28 20 22 26 20 L18 8 C12 6 8 8 6 12 C10 14 12 18 12 22 L20 22 L34 18 L42 16 L40 20 L34 22 L42 23 L34 25 L22 26 Z"/><circle class="dt-eye" cx="35" cy="18" r="1.4"/><path class="dt-breath" d="M42 19 C48 15 54 14 58 17 C54 21 48 23 42 22 Z"/><circle class="dt-ring" cx="44" cy="20" r="5"/></svg>` },
            { id: 'rise', label: 'Rise & roar', cls: 'st-rise', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M30 20 L14 8 C10 14 10 20 14 24 L26 24 L24 38 L36 38 L34 24 L46 24 C50 20 50 14 46 8 Z M26 16 L30 8 L34 16 Z"/><circle class="dt-eye" cx="28" cy="14" r="1.2"/><circle class="dt-eye" cx="32" cy="14" r="1.2"/><circle class="dt-ring" cx="30" cy="12" r="6"/></svg>` },
            { id: 'shadow', label: 'Shadow', cls: 'st-shadow', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M6 26 C14 26 20 22 26 20 L18 10 C12 8 8 10 6 14 C10 16 12 19 12 22 L20 22 L36 18 L44 17 L40 22 L24 26 Z"/><circle class="dt-eye" cx="36" cy="19" r="1.5"/></svg>` },
            { id: 'perch', label: 'Corner', cls: 'st-perch', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M6 28 C14 28 20 22 26 20 L18 8 C12 6 8 8 6 12 C10 14 12 18 12 22 L20 22 L34 18 L42 16 L40 20 L34 22 L42 23 L34 25 L22 26 Z"/><circle class="dt-eye" cx="35" cy="18" r="1.4"/><circle class="dt-ring" cx="44" cy="20" r="5"/></svg>` },
        ]
    },
    {
        id: 'phoenix',
        name: 'Phoenix',
        desc: 'Feathered firebird with radiant solar burst & embers.',
        defaultStyle: 'rise',
        icon: `<svg viewBox="0 0 40 30"><path class="ct-body" d="M20 7 L16 14 C10 9 5 8 2 9 C6 13 10 16 16 17 L18 22 L22 22 L24 17 C30 16 34 13 38 9 C35 8 30 9 24 14 Z"/><path class="ct-line" d="M18 22 L14 28 M20 22 L20 29 M22 22 L26 28"/><circle class="ct-accent" cx="20" cy="11" r="1.3"/></svg>`,
        styles: [
            { id: 'rise', label: 'Rise & flare', cls: 'st-rise', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M30 12 L24 20 C16 12 8 10 4 12 C10 18 16 22 24 24 L27 32 L33 32 L36 24 C44 22 50 18 56 12 C52 10 44 12 36 20 Z"/><circle class="dt-ring" cx="30" cy="20" r="10"/><circle class="dt-eye" cx="30" cy="16" r="1.4"/></svg>` },
            { id: 'swoop', label: 'Sky glide', cls: 'st-tilt', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M30 12 L24 20 C16 12 8 10 4 12 C10 18 16 22 24 24 L27 32 L33 32 L36 24 C44 22 50 18 56 12 C52 10 44 12 36 20 Z"/><circle class="dt-eye" cx="30" cy="16" r="1.4"/></svg>` },
            { id: 'burst', label: 'Solar burst', cls: '', svg: `<svg viewBox="0 0 60 44"><circle class="dt-ring" cx="30" cy="22" r="14"/><circle class="dt-ring" cx="30" cy="22" r="8"/><path class="dt-body" d="M30 14 L25 22 L12 18 L24 26 L30 34 L36 26 L48 18 L35 22 Z"/></svg>` },
        ]
    },
    {
        id: 'wolf',
        name: 'Wolf',
        desc: 'Howls at a crescent moon with pulsing ripple arcs.',
        defaultStyle: 'howl',
        icon: `<svg viewBox="0 0 40 30"><path class="ct-accent" d="M29 4 A5 5 0 1 0 33 12 A4 4 0 1 1 29 4 Z"/><path class="ct-body" d="M10 26 C12 20 15 16 20 14 L20 9 L23 13 L26 9 L27 14 L32 15 L28 19 L25 26 Z"/><path class="ct-line" d="M33 14 Q36 16 33 19"/></svg>`,
        styles: [
            { id: 'howl', label: 'Moon howl', cls: '', svg: `<svg viewBox="0 0 60 44"><path class="dt-eye" d="M44 8 A7 7 0 1 0 50 18 A5.5 5.5 0 1 1 44 8 Z"/><path class="dt-body" d="M14 36 C16 28 20 22 26 20 L26 12 L30 17 L34 12 L35 19 L42 20 L36 25 L32 36 Z"/><path class="dt-ring" d="M44 16 Q49 21 44 26"/></svg>` },
            { id: 'prowl', label: 'Night rise', cls: 'st-tilt', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M14 36 C16 28 20 22 26 20 L26 12 L30 17 L34 12 L35 19 L42 20 L36 25 L32 36 Z"/><circle class="dt-eye" cx="35" cy="19" r="1.4"/></svg>` },
            { id: 'shadow', label: 'Mist shadow', cls: 'st-shadow', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M14 36 C16 28 20 22 26 20 L26 12 L30 17 L34 12 L35 19 L42 20 L36 25 L32 36 Z"/><circle class="dt-eye" cx="35" cy="19" r="1.5"/></svg>` },
        ]
    },
    {
        id: 'koi',
        name: 'Koi',
        desc: 'Calm S-curve swimmer with soft ripples & bubbles.',
        defaultStyle: 'swim',
        icon: `<svg viewBox="0 0 40 30"><path class="ct-body" d="M33 15 C30 10 22 9 14 15 C22 21 30 20 33 15 Z M14 15 L6 10 L9 15 L6 20 Z"/><circle class="ct-line" cx="20" cy="15" r="9" opacity=".5"/><circle class="ct-accent" cx="29" cy="13" r="1.1"/></svg>`,
        styles: [
            { id: 'swim', label: 'S-curve swim', cls: '', svg: `<svg viewBox="0 0 60 44"><circle class="dt-ring" cx="30" cy="22" r="13"/><path class="dt-body" d="M46 22 C41 14 29 13 18 22 C29 31 41 30 46 22 Z M18 22 L8 15 L12 22 L8 29 Z"/><circle class="dt-eye" cx="40" cy="19" r="1.3"/></svg>` },
            { id: 'circle', label: 'Zen drift', cls: 'st-tilt', svg: `<svg viewBox="0 0 60 44"><circle class="dt-ring" cx="30" cy="22" r="14"/><path class="dt-body" d="M46 22 C41 14 29 13 18 22 C29 31 41 30 46 22 Z M18 22 L8 15 L12 22 L8 29 Z"/></svg>` },
            { id: 'leap', label: 'Ripple glide', cls: 'st-flip', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M46 22 C41 14 29 13 18 22 C29 31 41 30 46 22 Z M18 22 L8 15 L12 22 L8 29 Z"/><circle class="dt-ring" cx="38" cy="22" r="8"/></svg>` },
        ]
    },
    {
        id: 'owl',
        name: 'Owl',
        desc: 'Silent wings, glowing eyes & soft feather pulse.',
        defaultStyle: 'swoop',
        icon: `<svg viewBox="0 0 40 30"><path class="ct-body" d="M20 8 L17 13 C12 9 6 8 2 10 C6 15 10 17 16 17 L18 24 L22 24 L24 17 C30 17 34 15 38 10 C34 8 28 9 23 13 Z"/><circle class="ct-accent" cx="18" cy="12" r="1.1"/><circle class="ct-accent" cx="22" cy="12" r="1.1"/></svg>`,
        styles: [
            { id: 'swoop', label: 'Silent swoop', cls: '', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M30 12 L25 18 C17 12 9 11 4 14 C10 21 16 24 24 24 L27 32 L33 32 L36 24 C44 24 50 21 56 14 C51 11 43 12 35 18 Z"/><circle class="dt-eye" cx="28" cy="17" r="1.4"/><circle class="dt-eye" cx="32" cy="17" r="1.4"/><circle class="dt-ring" cx="30" cy="18" r="9"/></svg>` },
            { id: 'perch', label: 'Corner gaze', cls: 'st-perch', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M30 12 L25 18 C17 12 9 11 4 14 C10 21 16 24 24 24 L27 32 L33 32 L36 24 C44 24 50 21 56 14 C51 11 43 12 35 18 Z"/><circle class="dt-eye" cx="28" cy="17" r="1.4"/><circle class="dt-eye" cx="32" cy="17" r="1.4"/></svg>` },
            { id: 'shadow', label: 'Dusk glide', cls: 'st-shadow', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M30 12 L25 18 C17 12 9 11 4 14 C10 21 16 24 24 24 L27 32 L33 32 L36 24 C44 24 50 21 56 14 C51 11 43 12 35 18 Z"/><circle class="dt-eye" cx="28" cy="17" r="1.5"/><circle class="dt-eye" cx="32" cy="17" r="1.5"/></svg>` },
        ]
    },
    {
        id: 'kitsune',
        name: 'Kitsune',
        desc: 'Spirit fox with flowing tails & floating wisps.',
        defaultStyle: 'dash',
        icon: `<svg viewBox="0 0 40 30"><path class="ct-body" d="M14 16 C9 12 6 8 4 5 C8 7 11 10 14 14 Z M14 17 C9 16 5 16 2 18 C6 20 10 20 14 18 Z M14 17 C16 14 22 13 28 14 L30 9 L33 14 L37 16 L31 19 L22 19 L14 18 Z"/><circle class="ct-accent" cx="31" cy="15" r="1.1"/><circle class="ct-accent" cx="8" cy="10" r="1.1"/></svg>`,
        styles: [
            { id: 'dash', label: 'Spirit glide', cls: '', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M22 24 C14 18 9 12 6 7 C12 10 17 15 22 20 Z M22 24 C14 22 8 23 4 26 C10 29 16 29 22 26 Z M22 24 C26 19 34 18 42 20 L44 12 L48 19 L54 22 L46 26 L34 27 L22 26 Z"/><circle class="dt-eye" cx="46" cy="21" r="1.4"/><circle class="dt-ring" cx="14" cy="12" r="3"/><circle class="dt-ring" cx="46" cy="10" r="2.5"/></svg>` },
            { id: 'orbit', label: 'Wisp swirl', cls: 'st-flip', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M22 24 C14 18 9 12 6 7 C12 10 17 15 22 20 Z M22 24 C14 22 8 23 4 26 C10 29 16 29 22 26 Z M22 24 C26 19 34 18 42 20 L44 12 L48 19 L54 22 L46 26 L34 27 L22 26 Z"/><circle class="dt-ring" cx="30" cy="22" r="14"/></svg>` },
            { id: 'rise', label: 'Fox rise', cls: 'st-rise', svg: `<svg viewBox="0 0 60 44"><path class="dt-body" d="M22 24 C14 18 9 12 6 7 C12 10 17 15 22 20 Z M22 24 C14 22 8 23 4 26 C10 29 16 29 22 26 Z M22 24 C26 19 34 18 42 20 L44 12 L48 19 L54 22 L46 26 L34 27 L22 26 Z"/><circle class="dt-eye" cx="46" cy="21" r="1.4"/></svg>` },
        ]
    }
];

function ttGetCharMeta(id) {
    return TT_CHARACTERS.find(c => c.id === id) || TT_CHARACTERS[0];
}

function ttCharDuration(type, style) {
    if (type === 'dragon') return style === 'rise' ? 6200 : style === 'perch' ? 5400 : style === 'shadow' ? 8200 : 6800;
    if (type === 'phoenix') return style === 'swoop' ? 6800 : style === 'burst' ? 5800 : 6400;
    if (type === 'wolf') return style === 'prowl' ? 7200 : style === 'shadow' ? 7800 : 6800;
    if (type === 'koi') return style === 'circle' ? 9200 : style === 'leap' ? 7200 : 8600;
    if (type === 'owl') return style === 'perch' ? 6200 : style === 'shadow' ? 7600 : 6800;
    if (type === 'kitsune') return style === 'orbit' ? 7400 : style === 'rise' ? 6400 : 6800;
    return 6800;
}

let ttCharTimer = null;
let ttCharEndTimer = null;
let ttCharDetailsOpen = false;
let ttCharMountedType = '';

function ttRenderCharPicker() {
    const grid = document.getElementById('character-grid');
    if (!grid) return;
    grid.innerHTML = TT_CHARACTERS.map(c =>
        `<button class="char-tile" data-char="${c.id}" onclick="ttSelectCharacter('${c.id}')" aria-pressed="false" title="${ttEsc(c.name)}">
            <span class="char-tile-icon" aria-hidden="true">${c.icon}</span>
            <span>${ttEsc(c.name)}</span>
        </button>`
    ).join('');
}

function ttRenderCharStyles(meta, activeStyle) {
    const pick = document.getElementById('character-style-pick');
    if (!pick) return;
    if (!meta || meta.id === 'off') { pick.innerHTML = ''; return; }
    pick.innerHTML = meta.styles.map(s =>
        `<button class="pick-tile" data-cstyle="${s.id}" onclick="setPref('characterStyle', '${s.id}')" aria-pressed="${s.id === activeStyle}">
            <i class="pick-view char-style-tile ${s.cls}">${s.svg}</i>${ttEsc(s.label)}
        </button>`
    ).join('');
}

function ttSyncCharUI() {
    const type = ttPrefs.characterType || 'off';
    const meta = ttGetCharMeta(type);
    const style = (meta.styles && meta.styles.some(s => s.id === ttPrefs.characterStyle))
        ? ttPrefs.characterStyle
        : (meta.defaultStyle || '');

    document.querySelectorAll('#character-grid .char-tile').forEach(b => {
        b.setAttribute('aria-pressed', b.dataset.char === type);
    });

    const details = document.getElementById('character-details');
    const toggleBtn = document.getElementById('character-details-btn');
    const showDetails = type !== 'off' && ttCharDetailsOpen;
    if (details) details.hidden = !showDetails;
    if (toggleBtn) {
        toggleBtn.hidden = type === 'off';
        toggleBtn.setAttribute('aria-expanded', String(showDetails));
        toggleBtn.innerHTML = showDetails
            ? '<i class="fa-solid fa-chevron-up"></i> Hide details'
            : '<i class="fa-solid fa-sliders"></i> Customize';
    }

    const nameEl = document.getElementById('character-details-name');
    const descEl = document.getElementById('character-details-desc');
    if (nameEl) nameEl.textContent = meta.name;
    if (descEl) descEl.textContent = meta.desc;

    ttRenderCharStyles(meta, style);

    const chColor = ttPrefs.characterColor || '';
    const allSw = [...document.querySelectorAll('#character-swatches [data-value]')];
    allSw.forEach(b => {
        const active = b.dataset.value === chColor;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active);
    });
    const customSw = document.querySelector('#character-swatches .swatch-custom');
    if (customSw) customSw.classList.toggle('active', !!chColor && !allSw.some(b => b.dataset.value === chColor));
    const accentHexMap = { blue: '#5b9bff', green: '#3ecf8e', teal: '#35c9d6', violet: '#a78bfa', rose: '#ff7eb0', amber: '#f2c14e', white: '#f2f2f4' };
    const colInput = document.getElementById('pref-characterColor');
    if (colInput) colInput.value = chColor || (ttPrefs.accent === 'custom' && ttPrefs.accentColor ? ttPrefs.accentColor : (accentHexMap[ttPrefs.accent] || '#5b9bff'));

    document.querySelectorAll('#character-interval-pick .seg-btn').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.interval) === Number(ttPrefs.characterInterval || 5));
    });
    const out = document.getElementById('out-characterOpacity');
    if (out) out.textContent = `${ttPrefs.characterOpacity || 70}%`;
    const opInput = document.getElementById('pref-characterOpacity');
    if (opInput) opInput.value = ttPrefs.characterOpacity || 70;
}

function ttSelectCharacter(type) {
    const meta = ttGetCharMeta(type);
    const prevType = ttPrefs.characterType || 'off';
    if (type === 'off') {
        ttCharDetailsOpen = false;
        ttPrefs.characterType = 'off';
        ttSavePrefs();
        uiApplyAppearance();
        ttScheduleCharacter();
        return;
    }
    if (prevType === type) {
        // Clicking the active character toggles its details panel open/closed
        ttCharDetailsOpen = !ttCharDetailsOpen;
        ttSyncCharUI();
        return;
    }
    ttPrefs.characterType = type;
    ttPrefs.characterStyle = meta.defaultStyle;
    ttCharDetailsOpen = true;
    ttSavePrefs();
    uiApplyAppearance();
    ttScheduleCharacter();
    ttTriggerCharacter(false);
}

function ttToggleCharDetails() {
    if ((ttPrefs.characterType || 'off') === 'off') return;
    ttCharDetailsOpen = !ttCharDetailsOpen;
    ttSyncCharUI();
}

function ttClearCharacter() {
    clearTimeout(ttCharEndTimer);
    ttCharEndTimer = null;
    const host = document.getElementById('bg-character');
    if (!host) return;
    host.className = 'bg-character';
}

function ttTriggerCharacter(manual) {
    const host = document.getElementById('bg-character');
    if (!host) return;
    const type = ttPrefs.characterType || 'off';
    if (type === 'off' || !TT_CHARACTER_SVGS[type]) {
        if (manual) showToast('Pick a background character first to preview it');
        return;
    }
    if ((ttPrefs.motion || 'full') === 'off') {
        if (manual) showToast('Turn Animations on to preview the character');
        return;
    }
    if (!manual && document.hidden) return;
    const meta = ttGetCharMeta(type);
    const style = (meta.styles && meta.styles.some(s => s.id === ttPrefs.characterStyle))
        ? ttPrefs.characterStyle
        : meta.defaultStyle;

    // Lazy-mount only the active character SVG (zero idle DOM bloat)
    if (ttCharMountedType !== type) {
        host.innerHTML = `<div class="ch-flash"></div><div class="ch-actor">${TT_CHARACTER_SVGS[type]}</div>`;
        ttCharMountedType = type;
    }
    ttClearCharacter();
    void host.offsetWidth; // restart CSS keyframes cleanly
    host.classList.add('active', `char-${type}`, `mode-${style}`);
    ttCharEndTimer = setTimeout(ttClearCharacter, ttCharDuration(type, style) + 180);
}

function ttScheduleCharacter() {
    clearInterval(ttCharTimer);
    ttCharTimer = null;
    const type = ttPrefs.characterType || 'off';
    if (type === 'off' || (ttPrefs.motion || 'full') === 'off') {
        ttClearCharacter();
        return;
    }
    const mins = Math.max(1, Number(ttPrefs.characterInterval) || 5);
    ttCharTimer = setInterval(() => ttTriggerCharacter(false), mins * 60 * 1000);
}

function ttInitCharacters() {
    ttRenderCharPicker();
    ttSyncCharUI();
    ttScheduleCharacter();
}

