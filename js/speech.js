// js/speech.js
// ==========================================
// Speech Recognition
// PC / iPad / iPhone 対応改善版
// ==========================================

window.SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

window.myRecognition = null;

window.isForceStopped = false;
window.onResultGlobal = null;
window.onEndGlobal = null;

window.isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (
        navigator.platform === 'MacIntel' &&
        navigator.maxTouchPoints > 1
    );

window.isSpeechStarting = false;
window.lastSpeechError = null;
window.speechRestartTimer = null;
window.speechSessionId = 0;
window.speechRetryCount = 0;
let speechStartWatchdog=null, speechStopWatchdog=null;
function clearSpeechStartWatchdog(){if(speechStartWatchdog!==null){clearTimeout(speechStartWatchdog);speechStartWatchdog=null;}}
function clearSpeechStopWatchdog(){if(speechStopWatchdog!==null){clearTimeout(speechStopWatchdog);speechStopWatchdog=null;}}
function requestRecognitionStart(recognition){
    window.isSpeechStarting=true;
    clearSpeechStartWatchdog();
    // The main picture modes have a recoverable microphone-error UI.
    if(typeof window.handleSpeechFailure==='function'){
        speechStartWatchdog=setTimeout(()=>{
            speechStartWatchdog=null;
            if(window.myRecognition!==recognition||!window.isSpeechStarting||!window.isRecording)return;
            window.resetSpeechSession();
            window.handleSpeechFailure('start-timeout');
        },10000);
    }
    try{recognition.start();}catch(e){clearSpeechStartWatchdog();throw e;}
}
window.cancelSpeechRestart = function() {
    if (window.speechRestartTimer !== null) {
        clearTimeout(window.speechRestartTimer);
        window.speechRestartTimer = null;
    }
};


// ==========================================
// 初期化
// ==========================================

window.initSpeechRecognition = function(
    onResultCallback,
    onEndCallback
) {
    window.onResultGlobal = onResultCallback;
    window.onEndGlobal = onEndCallback;

    if (!window.SpeechRecognition) {
        console.warn(
            'SpeechRecognition API is not available.'
        );
        return false;
    }

    return true;
};


// ==========================================
// 認識オブジェクト生成
// ==========================================

window.createNewRecognition = function() {

    clearSpeechStartWatchdog();clearSpeechStopWatchdog();
    // 古いRecognitionを完全に停止
    if (window.myRecognition) {
        try {
            window.myRecognition.onstart = null;
            window.myRecognition.onresult = null;
            window.myRecognition.onerror = null;
            window.myRecognition.onend = null;
            window.myRecognition.abort();
        } catch (e) {}
    }

    const recognition =
        new window.SpeechRecognition();

    recognition.lang = 'en-US';

    // 途中結果を取得
    recognition.interimResults = true;

    // PCではcontinuous
    // iOSではfalseの方が安定しやすい
    recognition.continuous = !window.isIOS;

    // 複数候補は不要
    recognition.maxAlternatives = 1;

    window.myRecognition = recognition;
    const deliveredFinals = new Set();
    let lastInterim = null, ended = false;


    // ======================================
    // START
    // ======================================

    recognition.onstart = function() {
        if(recognition!==window.myRecognition||window.isForceStopped||!window.isRecording)return;

        console.log(
            '[SpeechRecognition] started'
        );

        clearSpeechStartWatchdog();
        window.isSpeechStarting = false;
        window.lastSpeechError = null;

        if (
            typeof window.handleSpeechStart ===
            'function'
        ) {
            window.handleSpeechStart();
        }
    };


    // ======================================
    // RESULT
    // ======================================

    recognition.onresult = function(event) {
        // Ignore events from an old or stopped recognition session.
        if (recognition !== window.myRecognition ||
            window.isForceStopped ||
            !window.isRecording) {
            return;
        }

        let finalTranscript = '';
        let interimTranscript = '';

        for (
            let i = event.resultIndex;
            i < event.results.length;
            i++
        ) {

            const result = event.results[i];

            if (result.isFinal) {
                // The API may replay a finalized result index. Preserve repeated
                // words at distinct indices and across new recognition objects.
                if (deliveredFinals.has(i)) continue;
                deliveredFinals.add(i);
                finalTranscript += (finalTranscript ? ' ' : '') +
                    String(result[0].transcript || '').trim();
            } else {
                interimTranscript += (interimTranscript ? ' ' : '') +
                    String(result[0].transcript || '').trim();
            }
        }

        if (finalTranscript.trim()) window.speechRetryCount = 0;
        // Identical interim-only events need no additional scoring or DOM updates.
        // A changed/cleared interim or a newly finalized result still reaches the UI.
        if (!finalTranscript.trim() && interimTranscript === lastInterim) return;
        lastInterim = interimTranscript;

        if (
            typeof window.onResultGlobal ===
            'function'
        ) {
            window.onResultGlobal(
                finalTranscript,
                interimTranscript
            );
        }
    };


    // ======================================
    // ERROR
    // ======================================

    recognition.onerror = function(event) {
        if(recognition!==window.myRecognition||window.isForceStopped||!window.isRecording)return;

        console.error(
            '[SpeechRecognition] error:',
            event.error,
            event.message || ''
        );

        clearSpeechStartWatchdog();
        window.lastSpeechError = event.error;
        window.isSpeechStarting = false;

        /*
         * permission系エラーは
         * 自動再起動しない
         */
        if (
            event.error === 'not-allowed' ||
            event.error ===
                'service-not-allowed' ||
            event.error === 'audio-capture'
        ) {

            window.isForceStopped = true;
            window.isRecording = false;

            let message =
                '音声認識を開始できませんでした。';

            if (
                event.error === 'not-allowed' ||
                event.error ===
                    'service-not-allowed'
            ) {

                message =
                    'マイクまたは音声認識の使用が許可されていません。\n\n' +
                    'iPadの場合はSafariでPicSpeakを開き、' +
                    '「設定」→「Safari」またはサイト設定から' +
                    'マイクの許可を確認してください。';

            } else if (
                event.error ===
                'audio-capture'
            ) {

                message =
                    'マイクを使用できません。\n\n' +
                    '他のアプリがマイクを使用していないか確認し、' +
                    'Safariを再起動してください。';
            }

            alert(message);

            if (
                typeof window.handleSpeechFailure ===
                'function'
            ) {
                window.handleSpeechFailure(
                    event.error
                );
            }
        }
    };


    // ======================================
    // END
    // ======================================

    recognition.onend = function() {
        if(recognition!==window.myRecognition||ended)return;
        ended=true;
        clearSpeechStartWatchdog();clearSpeechStopWatchdog();

        console.log(
            '[SpeechRecognition] ended',
            {
                isRecording:
                    window.isRecording,
                isForceStopped:
                    window.isForceStopped,
                error:
                    window.lastSpeechError
            }
        );

        window.isSpeechStarting = false;

        /*
         * ユーザーがSTOPした場合
         */
        if (
            window.isForceStopped ||
            !window.isRecording
        ) {

            if (['not-allowed','service-not-allowed','audio-capture'].includes(window.lastSpeechError))return;
            if (
                typeof window.onEndGlobal ===
                'function'
            ) {
                window.onEndGlobal();
            }

            return;
        }


        /*
         * permission系エラー後は
         * 再起動しない
         */
        if (
            window.lastSpeechError ===
                'not-allowed' ||
            window.lastSpeechError ===
                'service-not-allowed' ||
            window.lastSpeechError ===
                'audio-capture'
        ) {
            return;
        }


        /*
         * iOSは1回の認識が短時間で
         * 終了することがあるため再生成
         */
        if (window.speechRetryCount >= 4) {
            window.stopSpeech();
            if (typeof window.handleSpeechFailure === 'function') {
                window.handleSpeechFailure('repeated-recognition-end');
            }
            return;
        }

        const sessionId = window.speechSessionId;
        const delays = [700, 1400, 2800, 5600];
        const delayMs = delays[window.speechRetryCount++];

        window.cancelSpeechRestart();
        window.speechRestartTimer = setTimeout(function() {
            window.speechRestartTimer = null;

            if (sessionId !== window.speechSessionId ||
                window.isForceStopped || !window.isRecording ||
                window.isSpeechStarting) return;

            try {
                window.createNewRecognition();
                requestRecognitionStart(window.myRecognition);
            } catch (error) {
                console.error('[SpeechRecognition] restart failed', error);
                window.stopSpeech();
                if (typeof window.handleSpeechFailure === 'function') {
                    window.handleSpeechFailure('restart-failed');
                }
            }
        }, delayMs);
    };


    return recognition;
};


// ==========================================
// START
// ==========================================

window.startSpeech = function() {

    if (!window.SpeechRecognition) {

        alert(
            'このブラウザでは音声認識を利用できません。\n\n' +
            '対応ブラウザで開き、マイク権限を確認してください。iPadではSafariをお試しください。'
        );

        return false;
    }


    /*
     * 以前の
     *
     * if (window.isIPadChrome) return false;
     *
     * は削除。
     *
     * ブラウザ名だけで拒否せず、
     * APIが存在するなら実際に試す。
     */


    // 二重START防止
    if (window.isRecording && !window.isForceStopped) return true;
    if (window.isSpeechStarting) {
        console.log(
            '[SpeechRecognition] already starting'
        );
        return true;
    }


    window.cancelSpeechRestart();
    window.speechSessionId++;
    window.speechRetryCount = 0;
    window.isForceStopped = false;
    window.lastSpeechError = null;

    /*
     * onendが発生したときに
     * 再起動判断に必要
     */
    window.isRecording = true;

    try {

        window.createNewRecognition();
        requestRecognitionStart(window.myRecognition);

        console.log(
            '[SpeechRecognition] start requested',
            {
                isIOS:
                    window.isIOS,
                userAgent:
                    navigator.userAgent
            }
        );

        return true;

    } catch (e) {

        console.error(
            '音声認識の開始に失敗しました:',
            e
        );

        window.isSpeechStarting = false;
        window.isRecording = false;
        window.isForceStopped = true;
        window.cancelSpeechRestart();

        return false;
    }
};




// Snapshot results must be based on confirmed ASR text, not interim guesses.
// In contrast to stopSpeech(), this asks the recognizer to emit its final
// speech result before disabling result callbacks. A bounded fallback avoids
// trapping the interface if a mobile browser omits the end event.
window.snapshotRecognitionFinishPromise = null;
let cancelSnapshotFinish=null;
window.finishSnapshotSpeech = function() {
    if (window.snapshotRecognitionFinishPromise) {
        return window.snapshotRecognitionFinishPromise;
    }
    if (!window.myRecognition || window.isForceStopped || !window.isRecording ||
        window.speechRestartTimer !== null) {
        window.stopSpeech();
        return Promise.resolve();
    }

    window.cancelSpeechRestart();clearSpeechStartWatchdog();clearSpeechStopWatchdog();
    const recognition = window.myRecognition;
    const pending = new Promise(resolve => {
        let done = false;
        let fallbackTimer = null;
        const settle = () => {
            if (done) return;
            done = true;
            clearTimeout(fallbackTimer);
            // A newer session must not be shut down by a stale onend event.
            if (window.myRecognition === recognition) {
                recognition.onend = null;
                recognition.onerror = null;
                window.isForceStopped = true;
                window.isRecording = false;
                window.isSpeechStarting = false;
                window.speechSessionId++;
                window.speechRetryCount = 0;
            }
            resolve();
        };
        cancelSnapshotFinish=settle;
        recognition.onend = settle; // Suppress the normal auto-restart path.
        recognition.onerror = event => {
            console.warn('[SpeechRecognition] finish event:', event?.error);
            settle();
        };
        fallbackTimer = setTimeout(() => {
            try { recognition.abort(); } catch (error) {}
            settle();
        }, 2500);
        try {
            recognition.stop();
        } catch (error) {
            console.warn('[SpeechRecognition] finish stop failed:', error);
            settle();
        }
    }).finally(() => {
        if(window.snapshotRecognitionFinishPromise===pending){window.snapshotRecognitionFinishPromise=null;cancelSnapshotFinish=null;}
    });
    window.snapshotRecognitionFinishPromise=pending;
    return pending;
};

// ==========================================
// STOP
// ==========================================

// A new attempt must never inherit a microphone, pending finalization or restart.
window.resetSpeechSession=function(){
    clearSpeechStartWatchdog();clearSpeechStopWatchdog();
    window.cancelSpeechRestart();
    window.speechSessionId++;
    window.speechRetryCount=0;
    window.isForceStopped=true;
    window.isRecording=false;
    window.isSpeechStarting=false;
    window.lastSpeechError=null;
    const previous=window.myRecognition;
    window.myRecognition=null;
    if(previous){
        previous.onstart=previous.onresult=previous.onerror=previous.onend=null;
    }
    const settle=cancelSnapshotFinish;
    cancelSnapshotFinish=null;
    window.snapshotRecognitionFinishPromise=null;
    if(settle)settle();
    if(previous){try{previous.abort();}catch(_){}}
};
window.stopSpeech = function() {

    const wasActive=window.isRecording||window.isSpeechStarting;
    const waiting=window.speechRestartTimer!==null;
    if(!wasActive&&speechStopWatchdog!==null)return;
    clearSpeechStartWatchdog();clearSpeechStopWatchdog();
    window.cancelSpeechRestart();
    window.speechSessionId++;
    window.speechRetryCount = 0;
    window.isForceStopped = true;
    window.isRecording = false;
    window.isSpeechStarting = false;

    if(waiting){
        // The previous native recognition has already ended. There will not
        // necessarily be another end event to restore the pause controls.
        window.resetSpeechSession();
        if(wasActive)window.onEndGlobal?.();
        return;
    }
    if (window.myRecognition) {
        const recognition=window.myRecognition;
        // Some mobile recognizers never emit onend after stop. Restore UI
        // exactly once and release native microphone; no automatic restart.
        if(wasActive){
            speechStopWatchdog=setTimeout(()=>{
                speechStopWatchdog=null;
                if(window.myRecognition!==recognition||window.isRecording)return;
                window.resetSpeechSession();
                window.onEndGlobal?.();
            },2500);
        }
        try {

            recognition.stop();

        } catch (e) {

            console.error(
                '音声認識の停止に失敗:',
                e
            );
        }
    }
};