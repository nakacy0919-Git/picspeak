// PicSpeak splash: compositor-friendly motion, no animated blur or full-screen zoom.
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('dynamicSplashScreen')) return;
    const style = document.createElement('style');
    style.textContent = `
        #dynamicSplashScreen {
            position:fixed; inset:0; z-index:9999; display:flex; align-items:center;
            justify-content:center; overflow:hidden; isolation:isolate;
            background:radial-gradient(ellipse at 51% 47%,#1b192b 0%,#101624 42%,#070c16 100%);
            color:white; opacity:1;
            transition:opacity .48s cubic-bezier(.22,.61,.36,1);
        }
        #dynamicSplashScreen .ps-splash-content {
            position:relative; z-index:1; display:flex; flex-direction:column;
            align-items:center; width:100%; padding:20px; text-align:center;
            transition:transform .48s cubic-bezier(.22,.61,.36,1);
        }
        .ps-splash-logo-shell {
            position:relative; width:clamp(150px,35vh,288px); aspect-ratio:1;
            margin-bottom:clamp(18px,4vh,32px); isolation:isolate;
            animation:psSplashRise .85s cubic-bezier(.16,1,.3,1) both;
        }
        .ps-splash-logo-shell::before {
            content:""; position:absolute; inset:-27%; z-index:-1; border-radius:50%;
            background:radial-gradient(circle,#f9731666 0%,#ec48994d 35%,#ec489900 69%);
            animation:psSplashGlow 4s ease-in-out infinite;
        }
        .ps-splash-logo-shell img {
            display:block; width:100%; height:100%; object-fit:contain; border-radius:50%;
            box-shadow:0 0 25px #ec48994d,0 0 45px #f9731629;
        }
        .ps-splash-kicker {
            margin:0 0 clamp(16px,3.3vh,28px); color:#f472b6; font-weight:700;
            font-size:clamp(9px,1.3vw,12px); letter-spacing:.29em; text-transform:uppercase;
            animation:psSplashRise .72s cubic-bezier(.16,1,.3,1) .12s both;
        }
        .ps-splash-heading {
            margin:0 0 clamp(28px,7vh,56px); font-family:Georgia,'Times New Roman',serif;
            font-size:clamp(1.65rem,5.3vw,3.5rem); line-height:1.18; font-weight:700;
            letter-spacing:.02em; text-shadow:0 4px 15px #0005;
            animation:psSplashRise .82s cubic-bezier(.16,1,.3,1) .22s both;
        }
        .ps-splash-heading .ps-brand {
            color:#f43f5e; background:linear-gradient(100deg,#ec4899,#f43f5e 52%,#f97316);
            -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent;
            text-shadow:none;
        }
        .ps-splash-action { animation:psSplashRise .7s cubic-bezier(.16,1,.3,1) .38s both; }
        #enterPicSpeakBtn {
            display:flex; align-items:center; gap:12px; border:1px solid #ffffff4d;
            background:#ffffff0c; color:#fff; padding:14px 32px; border-radius:999px;
            font-size:clamp(13px,1.5vw,16px); font-weight:700; letter-spacing:.08em;
            cursor:pointer; transition:transform .22s ease,background-color .22s ease;
        }
        @media(hover:hover){#enterPicSpeakBtn:hover{transform:translateY(-2px) scale(1.025);background:#ffffff20;}}
        #enterPicSpeakBtn:active{transform:scale(.98);}
        #enterPicSpeakBtn:focus-visible{outline:2px solid #f9a8d4;outline-offset:5px;}
        #dynamicSplashScreen.is-leaving {opacity:0;pointer-events:none;will-change:opacity;}
        #dynamicSplashScreen.is-leaving .ps-splash-content {transform:scale(1.045);}
        #dynamicSplashScreen.is-leaving .ps-splash-logo-shell::before {animation-play-state:paused;}
        @keyframes psSplashRise {
            from{opacity:0;transform:translate3d(0,13px,0) scale(.975);}
            to{opacity:1;transform:translate3d(0,0,0) scale(1);}
        }
        @keyframes psSplashGlow {0%,100%{opacity:.58;transform:scale(.97);}50%{opacity:.9;transform:scale(1.04);}}
        @media(max-height:500px){.ps-splash-logo-shell{width:clamp(90px,30vh,150px);margin-bottom:12px}.ps-splash-kicker{margin-bottom:12px}.ps-splash-heading{margin-bottom:18px}#enterPicSpeakBtn{padding:10px 24px}}
        @media(prefers-reduced-motion:reduce){
            #dynamicSplashScreen,#dynamicSplashScreen *,#dynamicSplashScreen *::before{
                animation:none!important;transition:none!important;
            }
        }
    `;
    document.head.appendChild(style);
    const splash = document.createElement('div');
    splash.id = 'dynamicSplashScreen';
    splash.setAttribute('role','dialog');
    splash.setAttribute('aria-modal','true');
    splash.setAttribute('aria-labelledby','psSplashHeading');
    splash.innerHTML = `
        <div id="splashContent" class="ps-splash-content">
            <div class="ps-splash-logo-shell"><img src="assets/picspeaklogo.png" alt="PicSpeak Logo" decoding="async" fetchpriority="high"></div>
            <p class="ps-splash-kicker">English Speaking Platform</p>
            <h1 id="psSplashHeading" class="ps-splash-heading">Welcome to <span class="ps-brand">PicSpeak!</span></h1>
            <div class="ps-splash-action"><button id="enterPicSpeakBtn" type="button">ENTER PICSPEAK <span aria-hidden="true">➔</span></button></div>
        </div>
    `;
    document.body.appendChild(splash);
    const app = document.querySelector('.app-container');
    const wasInert = app?.hasAttribute('inert');
    if(app) app.setAttribute('inert','');
    const button = splash.querySelector('#enterPicSpeakBtn');
    let leaving = false, finished = false, fallback;
    const finish = () => {
        if(finished) return;
        finished = true; clearTimeout(fallback);
        splash.remove(); style.remove();
        if(app && !wasInert) app.removeAttribute('inert');
        document.dispatchEvent(new Event('picspeak:splash-dismissed'));
    };
    button.addEventListener('click', () => {
        if(leaving) return;
        leaving = true; button.disabled = true;
        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) {finish();return;}
        splash.addEventListener('transitionend', e => {
            if(e.target===splash && e.propertyName==='opacity') finish();
        });
        splash.classList.add('is-leaving');
        fallback=setTimeout(finish,650);
    });
});
