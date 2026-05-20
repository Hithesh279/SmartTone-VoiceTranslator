/* ==========================================================================
   SMARTTONE TRANSLATOR - INTERACTIVE JAVASCRIPT CONTROLLER
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // 1. STATE & CONSTANTS
    // ----------------------------------------------------------------------
    const state = {
        isRecording: false,
        isSpeaking: false,
        isTranslating: false,
        voices: [],
        history: JSON.parse(localStorage.getItem('smarttone_history') || '[]'),
        audioPlayer: new Audio(),
        config: {
            useGemini: localStorage.getItem('smarttone_use_gemini') === 'true',
            geminiKey: localStorage.getItem('smarttone_gemini_key') || '',
            autoplay: localStorage.getItem('smarttone_autoplay') !== 'false',
            ttsRate: parseFloat(localStorage.getItem('smarttone_tts_rate') || '1.0'),
            ttsPitch: parseFloat(localStorage.getItem('smarttone_tts_pitch') || '1.0'),
            selectedVoiceName: localStorage.getItem('smarttone_tts_voice_name') || 'default',
            sourceLang: localStorage.getItem('smarttone_source_lang') || 'en-US',
            targetLang: localStorage.getItem('smarttone_target_lang') || 'hi-IN'
        }
    };

    const LANG_MAP = {
        'en-US': { name: 'English', flag: '🇬🇧', iso2: 'en', sample: 'Hello, welcome to SmartTone Voice Translator.' },
        'hi-IN': { name: 'Hindi', flag: '🇮🇳', iso2: 'hi', sample: 'नमस्ते, स्मार्टटोन वॉयस ट्रांसलेटर में आपका स्वागत है।' },
        'ta-IN': { name: 'Tamil', flag: '🇮🇳', iso2: 'ta', sample: 'வணக்கம், ஸ்மார்ட்டோன் குரல் மொழிபெயர்ப்பாளருக்கு உங்களை வரவேற்கிறோம்.' },
        'te-IN': { name: 'Telugu', flag: '🇮🇳', iso2: 'te', sample: 'నమస్కారం, స్మార్ట్‌టోన్ వాయిస్ ట్రాన్స్‌లేటర్‌కు స్వాగతం.' },
        'kn-IN': { name: 'Kannada', flag: '🇮🇳', iso2: 'kn', sample: 'ನಮಸ್ಕಾರ, ಸ್ಮಾರ್ಟ್ ಟೋನ್ ಧ್ವನಿ ಅನುವಾದಕಕ್ಕೆ ನಿಮಗೆ ಸ್ವಾಗತ.' }
    };

    // ----------------------------------------------------------------------
    // 2. DOM ELEMENT QUERY SELECTORS
    // ----------------------------------------------------------------------
    const elements = {
        // Text Areas & Overlays
        sourceText: document.getElementById('source-text'),
        targetText: document.getElementById('target-text'),
        listeningOverlay: document.getElementById('listening-overlay'),
        loadingOverlay: document.getElementById('loading-overlay'),
        
        // Selectors & Info
        selectSourceLang: document.getElementById('select-source-lang'),
        selectTargetLang: document.getElementById('select-target-lang'),
        sourceCount: document.getElementById('source-count'),
        modeIcon: document.getElementById('mode-icon'),
        modeText: document.getElementById('mode-text'),
        statusMsg: document.getElementById('status-msg'),
        statusDot: document.getElementById('status-dot'),

        // Panels
        panelSource: document.getElementById('panel-source'),
        panelTarget: document.getElementById('panel-target'),

        // Action Buttons
        btnMic: document.getElementById('btn-mic'),
        micTip: document.getElementById('mic-tip'),
        btnPreviewSource: document.getElementById('btn-preview-source'),
        btnPreviewTarget: document.getElementById('btn-preview-target'),
        btnClearSource: document.getElementById('btn-clear-source'),
        btnListenSource: document.getElementById('btn-listen-source'),
        btnCopyTranslation: document.getElementById('btn-copy-translation'),
        btnShareTranslation: document.getElementById('btn-share-translation'),
        btnSpeakTranslation: document.getElementById('btn-speak-translation'),

        // Settings Controls
        btnSettingsToggle: document.getElementById('btn-settings-toggle'),
        btnSettingsClose: document.getElementById('btn-settings-close'),
        settingsDrawer: document.getElementById('settings-drawer'),
        drawerOverlay: document.getElementById('drawer-overlay'),
        toggleAiEngine: document.getElementById('toggle-ai-engine'),
        engineBadge: document.getElementById('engine-badge'),
        geminiKeyContainer: document.getElementById('gemini-key-container'),
        geminiApiKeyInput: document.getElementById('gemini-api-key'),
        btnToggleKeyVisibility: document.getElementById('btn-toggle-key-visibility'),
        selectTtsVoice: document.getElementById('select-tts-voice'),
        sliderSpeed: document.getElementById('slider-speed'),
        valSpeed: document.getElementById('val-speed'),
        sliderPitch: document.getElementById('slider-pitch'),
        valPitch: document.getElementById('val-pitch'),
        checkboxAutoplay: document.getElementById('checkbox-autoplay'),
        btnThemeToggle: document.getElementById('btn-theme-toggle'),

        // History UI
        historyList: document.getElementById('history-list'),
        historyEmpty: document.getElementById('history-empty'),
        btnClearHistory: document.getElementById('btn-clear-history'),

        // Feedback Toast
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toast-message')
    };

    // Initialize UI icon renderings
    lucide.createIcons();

    // ----------------------------------------------------------------------
    // 3. CORE SPEECH SERVICE API (STT & TTS)
    // ----------------------------------------------------------------------
    
    // SPEECH RECOGNITION (STT) INIT
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;

        recognition.onstart = () => {
            setRecordingState(true);
            updateStatus('SmartTone Listening...', 'listening');
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            // Loop from 0 to compile full context instead of event.resultIndex (fixes overwriting)
            for (let i = 0; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }

            // Render live draft (finalized + interim text)
            if (finalTranscript || interimTranscript) {
                elements.sourceText.value = finalTranscript + interimTranscript;
                updateCharacterCount();
            }
        };

        recognition.onerror = (event) => {
            console.error('Speech Recognition Error:', event.error);
            setRecordingState(false);
            
            if (event.error === 'not-allowed') {
                showToast('Microphone permission blocked. Please allow mic access in your address bar.');
                updateStatus('Mic Blocked', 'default');
            } else if (event.error === 'no-speech') {
                showToast('No speech detected. Please speak closer to your mic.');
                updateStatus('No Speech Detected', 'default');
            } else if (event.error === 'service-not-allowed') {
                showToast('Network STT service not allowed. Try English or check internet.');
                updateStatus('STT Error', 'default');
            } else {
                showToast(`Speech Input Error: ${event.error}`);
                updateStatus('STT Error', 'default');
            }
        };

        recognition.onend = () => {
            setRecordingState(false);
            updateStatus('SmartTone Ready', 'active');
            
            // Auto trigger translation if voice input was received
            const textToTranslate = elements.sourceText.value.trim();
            if (textToTranslate) {
                triggerTranslation(textToTranslate);
            }
        };

        // Warn user if the site is served under an insecure HTTP origin (non-localhost)
        if (window.location.protocol !== 'https:' && 
            window.location.hostname !== 'localhost' && 
            window.location.hostname !== '127.0.0.1') {
            setTimeout(() => {
                showToast('⚠️ Microphone STT requires HTTPS or localhost due to browser security rules.');
            }, 3000);
        }
    } else {
        elements.btnMic.style.opacity = '0.5';
        elements.micTip.textContent = 'STT Not Supported';
        console.warn('SpeechRecognition is not supported by this browser.');
    }

    // SPEECH SYNTHESIS (TTS) INIT
    const synth = window.speechSynthesis;
    let currentSpeechUtterance = null;

    function populateVoices() {
        if (!synth) return;
        
        // Fetch voices from standard API
        state.voices = synth.getVoices();
        
        // Clear options except default
        elements.selectTtsVoice.innerHTML = '<option value="default">System Default Voice</option>';
        
        // Populate voices matching the chosen languages
        state.voices.forEach(voice => {
            const isTargetSupported = ['en', 'hi', 'ta', 'te', 'kn'].some(langCode => 
                voice.lang.toLowerCase().startsWith(langCode)
            );

            if (isTargetSupported) {
                const option = document.createElement('option');
                option.value = voice.name;
                option.textContent = `${voice.name} (${voice.lang})`;
                if (voice.name === state.config.selectedVoiceName) {
                    option.selected = true;
                }
                elements.selectTtsVoice.appendChild(option);
            }
        });
    }

    // Handle asynchronous loading of speech synthesis voices
    if (synth) {
        populateVoices();
        if (synth.onvoiceschanged !== undefined) {
            synth.onvoiceschanged = populateVoices;
        }
    }

    // Speak function (Hybrid Local Synth + Cloud Fallback for 100% reliability)
    function speakText(text, locale) {
        if (!text) return;
        
        stopSpeaking(); // Cancel current readouts

        const baseLocale = locale.split('-')[0]; // en, hi, ta, te, kn

        // 1. Try browser local Speech Synthesis first
        if (synth) {
            // Re-fetch voices if list is empty
            if (state.voices.length === 0) {
                state.voices = synth.getVoices();
            }

            // Find matching voice
            let matchingVoice = state.voices.find(v => v.name === state.config.selectedVoiceName);
            if (!matchingVoice || state.config.selectedVoiceName === 'default') {
                matchingVoice = state.voices.find(v => 
                    v.lang.toLowerCase().startsWith(baseLocale)
                );
            }

            // If a native voice package is installed, use the browser's built-in engine
            if (matchingVoice) {
                try {
                    const utterance = new SpeechSynthesisUtterance(text);
                    utterance.voice = matchingVoice;
                    utterance.rate = state.config.ttsRate;
                    utterance.pitch = state.config.ttsPitch;

                    utterance.onstart = () => {
                        setSpeakingState(true);
                    };
                    utterance.onend = () => {
                        setSpeakingState(false);
                    };
                    utterance.onerror = (e) => {
                        console.warn('Local SpeechSynthesis error, falling back to cloud TTS:', e);
                        playCloudTts(text, baseLocale);
                    };

                    currentSpeechUtterance = utterance;
                    synth.speak(utterance);
                    return; // Local speaker launched successfully
                } catch (err) {
                    console.warn('Local SpeechSynthesis execution failed, falling back to cloud TTS:', err);
                }
            }
        }

        // 2. Cloud Fallback: Streams fluid natural voices (works on Brave/Chrome/Edge instantly)
        playCloudTts(text, baseLocale);
    }

    function playCloudTts(text, baseLocale) {
        setSpeakingState(true);
        
        // Call local server tts proxy to bypass browser 403 referrer blocks
        const url = `/api/tts?text=${encodeURIComponent(text)}&lang=${baseLocale}`;
        
        try {
            if (!state.audioPlayer) {
                state.audioPlayer = new Audio();
            }
            const audio = state.audioPlayer;
            audio.src = url;
            
            // Apply speed slider values
            audio.playbackRate = state.config.ttsRate;
            
            audio.onended = () => {
                setSpeakingState(false);
            };
            
            audio.onerror = (e) => {
                console.error('Cloud TTS Audio Error:', e);
                setSpeakingState(false);
                showToast('Voice playback failed. Check your speaker connection.');
            };

            audio.play().catch(err => {
                console.error('Audio play failed:', err);
                setSpeakingState(false);
                showToast('Voice playback blocked. Please interact with the page first.');
            });
        } catch (err) {
            console.error('Cloud TTS instantiation error:', err);
            setSpeakingState(false);
        }
    }

    function stopSpeaking() {
        // Stop browser SpeechSynthesis
        if (synth && synth.speaking) {
            synth.cancel();
        }
        
        // Stop global Audio Player
        if (state.audioPlayer) {
            try {
                state.audioPlayer.pause();
                state.audioPlayer.src = '';
            } catch (err) {
                console.warn('Error pausing global audio player:', err);
            }
        }
        
        setSpeakingState(false);
    }

    // ----------------------------------------------------------------------
    // 4. TRANSLATION SERVICES (FREE & GEMINI PREMIUM AI)
    // ----------------------------------------------------------------------
    
    async function triggerTranslation(text) {
        if (!text) return;
        
        setTranslationState(true);
        updateStatus('Translating text...', 'active');

        const sLang = state.config.sourceLang;
        const tLang = state.config.targetLang;

        if (sLang === tLang) {
            // If languages are the same, reflect directly
            elements.targetText.value = text;
            finishTranslation(text, sLang, tLang);
            return;
        }

        try {
            let translatedResult = '';
            
            if (state.config.useGemini && state.config.geminiKey) {
                // PREMIUM GEMINI AI TRANSLATION
                translatedResult = await translateWithGemini(text, sLang, tLang);
            } else {
                // STANDARD MYMEMORY TRANSLATION
                translatedResult = await translateWithMyMemory(text, sLang, tLang);
            }

            elements.targetText.value = translatedResult;
            finishTranslation(translatedResult, sLang, tLang);
            
        } catch (error) {
            console.error('Translation Dispatch Error:', error);
            showToast(`Translation Failed: ${error.message}`);
            elements.targetText.value = `[Error] ${error.message}`;
            setTranslationState(false);
            updateStatus('SmartTone Ready', 'active');
        }
    }

    // MyMemory API Translation Handler
    async function translateWithMyMemory(text, fromLocale, toLocale) {
        const fromIso = LANG_MAP[fromLocale].iso2;
        const toIso = LANG_MAP[toLocale].iso2;
        
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${fromIso}|${toIso}`;
        
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`MyMemory API responded with status ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.responseStatus !== 200) {
            throw new Error(data.responseDetails || 'MyMemory translation failed');
        }
        
        return data.responseData.translatedText;
    }

    // Gemini Developer API Content Generation
    async function translateWithGemini(text, fromLocale, toLocale) {
        const fromName = LANG_MAP[fromLocale].name;
        const toName = LANG_MAP[toLocale].name;
        const apiKey = state.config.geminiKey;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        
        const payload = {
            contents: [{
                parts: [{
                    text: `You are an expert real-time voice translator engine. Translate this text directly from ${fromName} into ${toName}.
Do NOT provide explanations, guides, notes, or intros. Return ONLY the direct, natural translation spoken contextually.
Keep the style informal, warm, and highly natural for voice transcription.

Source Text:
${text}`
                }]
            }],
            generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 500
            }
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorDetails = await response.text();
            console.error('Gemini Error response details:', errorDetails);
            throw new Error(`Gemini AI service error: Code ${response.status}`);
        }

        const data = await response.json();
        
        if (!data.candidates || data.candidates.length === 0 || !data.candidates[0].content || !data.candidates[0].content.parts[0]) {
            throw new Error('Gemini AI returned empty content candidate details.');
        }

        return data.candidates[0].content.parts[0].text.trim();
    }

    // Completes translation pipeline
    function finishTranslation(translatedText, srcLang, tgtLang) {
        setTranslationState(false);
        updateStatus('SmartTone Ready', 'active');
        
        // Add to history records
        addHistoryItem(elements.sourceText.value.trim(), translatedText, srcLang, tgtLang);

        // Autoplay target language synthesis
        if (state.config.autoplay && translatedText) {
            // Delay synthesis slightly for polished UI transition
            setTimeout(() => {
                speakText(translatedText, tgtLang);
            }, 300);
        }
    }

    // ----------------------------------------------------------------------
    // 5. UI STATE MANAGER BINDINGS
    // ----------------------------------------------------------------------
    
    function setRecordingState(isRec) {
        state.isRecording = isRec;
        if (isRec) {
            elements.panelSource.classList.add('recording-active');
            elements.btnMic.classList.add('listening');
            elements.micTip.classList.add('listening');
            elements.micTip.textContent = 'LISTENING...';
            elements.listeningOverlay.classList.add('active');
            elements.btnMic.querySelector('.mic-icon').classList.add('hidden');
            elements.btnMic.querySelector('.mic-icon-off').classList.remove('hidden');
            elements.statusDot.className = 'indicator-dot listening';
            stopSpeaking();
        } else {
            elements.panelSource.classList.remove('recording-active');
            elements.btnMic.classList.remove('listening');
            elements.micTip.classList.remove('listening');
            elements.micTip.textContent = 'TAP TO SPEAK';
            elements.listeningOverlay.classList.remove('active');
            elements.btnMic.querySelector('.mic-icon').classList.remove('hidden');
            elements.btnMic.querySelector('.mic-icon-off').classList.add('hidden');
            elements.statusDot.className = 'indicator-dot active';
        }
    }

    function setSpeakingState(isSpe) {
        state.isSpeaking = isSpe;
        if (isSpe) {
            elements.panelTarget.classList.add('speaking-active');
            elements.btnSpeakTranslation.classList.add('speaking');
            elements.btnSpeakTranslation.querySelector('span').textContent = 'STOP';
        } else {
            elements.panelTarget.classList.remove('speaking-active');
            elements.btnSpeakTranslation.classList.remove('speaking');
            elements.btnSpeakTranslation.querySelector('span').textContent = 'SPEAK';
        }
    }

    function setTranslationState(isTrans) {
        state.isTranslating = isTrans;
        if (isTrans) {
            elements.loadingOverlay.classList.add('active');
            elements.btnSpeakTranslation.classList.remove('active');
        } else {
            elements.loadingOverlay.classList.remove('active');
            elements.btnSpeakTranslation.classList.add('active');
        }
    }

    function updateCharacterCount() {
        elements.sourceCount.textContent = elements.sourceText.value.length;
    }

    function updateStatus(message, type = 'active') {
        elements.statusMsg.textContent = message;
    }

    function showToast(message) {
        elements.toastMessage.textContent = message;
        elements.toast.classList.remove('hidden');
        
        setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, 3500);
    }

    function updateEngineUI() {
        if (state.config.useGemini) {
            elements.engineBadge.textContent = 'Gemini AI';
            elements.engineBadge.style.color = 'var(--accent-indigo)';
            elements.engineBadge.style.borderColor = 'var(--accent-indigo)';
            elements.geminiKeyContainer.classList.remove('hidden');
            elements.modeIcon.setAttribute('data-lucide', 'cpu');
            elements.modeText.textContent = 'Gemini AI Translate';
            
            if (!state.config.geminiKey) {
                showToast('Please enter your Gemini API Key in configs to enable Premium AI translations.');
            }
        } else {
            elements.engineBadge.textContent = 'Standard';
            elements.engineBadge.style.color = 'var(--accent-cyan)';
            elements.engineBadge.style.borderColor = 'var(--accent-cyan)';
            elements.geminiKeyContainer.classList.add('hidden');
            elements.modeIcon.setAttribute('data-lucide', 'languages');
            elements.modeText.textContent = 'Standard Translate';
        }
        lucide.createIcons();
    }

    // ----------------------------------------------------------------------
    // 6. PERSISTENCE & HISTORY LOGS
    // ----------------------------------------------------------------------
    
    function saveConfig() {
        localStorage.setItem('smarttone_use_gemini', state.config.useGemini);
        localStorage.setItem('smarttone_gemini_key', state.config.geminiKey);
        localStorage.setItem('smarttone_autoplay', state.config.autoplay);
        localStorage.setItem('smarttone_tts_rate', state.config.ttsRate);
        localStorage.setItem('smarttone_tts_pitch', state.config.ttsPitch);
        localStorage.setItem('smarttone_tts_voice_name', state.config.selectedVoiceName);
        localStorage.setItem('smarttone_source_lang', state.config.sourceLang);
        localStorage.setItem('smarttone_target_lang', state.config.targetLang);
    }

    function addHistoryItem(srcText, tgtText, srcLang, tgtLang) {
        if (!srcText || !tgtText) return;

        // Prevent duplicate consecutive translations in log
        if (state.history.length > 0 && state.history[0].sourceText === srcText && state.history[0].targetLang === tgtLang) {
            return;
        }

        const item = {
            id: Date.now().toString(),
            sourceText: srcText,
            targetText: tgtText,
            sourceLang: srcLang,
            targetLang: tgtLang,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        state.history.unshift(item);
        
        // Keep maximum of 15 logs
        if (state.history.length > 15) {
            state.history.pop();
        }

        localStorage.setItem('smarttone_history', JSON.stringify(state.history));
        renderHistory();
    }

    function deleteHistoryItem(id) {
        state.history = state.history.filter(item => item.id !== id);
        localStorage.setItem('smarttone_history', JSON.stringify(state.history));
        renderHistory();
        showToast('Translation log item removed.');
    }

    function renderHistory() {
        elements.historyList.innerHTML = '';
        
        if (state.history.length === 0) {
            elements.historyEmpty.classList.remove('hidden');
            return;
        }
        
        elements.historyEmpty.classList.add('hidden');

        state.history.forEach(item => {
            const card = document.createElement('div');
            card.className = 'history-card animate-fade-in';
            card.setAttribute('data-id', item.id);

            const srcMap = LANG_MAP[item.sourceLang] || { flag: '❓', name: 'Unknown' };
            const tgtMap = LANG_MAP[item.targetLang] || { flag: '❓', name: 'Unknown' };

            card.innerHTML = `
                <div class="history-bubbles">
                    <div class="history-bubble history-bubble-source">
                        <span class="lang-flag">${srcMap.flag}</span>
                        <div class="history-bubble-content">
                            <span class="history-bubble-label">${srcMap.name}</span>
                            <span class="history-bubble-text">${escapeHtml(item.sourceText)}</span>
                        </div>
                    </div>
                    <div class="history-bubble history-bubble-target">
                        <span class="lang-flag">${tgtMap.flag}</span>
                        <div class="history-bubble-content">
                            <span class="history-bubble-label">${tgtMap.name}</span>
                            <span class="history-bubble-text">${escapeHtml(item.targetText)}</span>
                        </div>
                    </div>
                </div>
                <div class="history-card-actions">
                    <button class="action-btn-sm play-history-btn" title="Speak translation">
                        <i data-lucide="volume-2"></i>
                    </button>
                    <button class="action-btn-sm copy-history-btn" title="Copy translated text">
                        <i data-lucide="copy"></i>
                    </button>
                    <button class="action-btn-sm delete-history-btn" title="Delete log">
                        <i data-lucide="x"></i>
                    </button>
                </div>
            `;

            // Bind Event Listeners dynamically
            card.querySelector('.play-history-btn').addEventListener('click', () => {
                speakText(item.targetText, item.targetLang);
            });

            card.querySelector('.copy-history-btn').addEventListener('click', () => {
                navigator.clipboard.writeText(item.targetText);
                showToast('Translated text copied to clipboard.');
            });

            card.querySelector('.delete-history-btn').addEventListener('click', () => {
                deleteHistoryItem(item.id);
            });

            elements.historyList.appendChild(card);
        });

        lucide.createIcons();
    }

    function escapeHtml(str) {
        return str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // ----------------------------------------------------------------------
    // 7. INTERACTIVE EVENT BINDINGS
    // ----------------------------------------------------------------------
    
    // MICROPHONE BINDING (STT TRIGGER)
    elements.btnMic.addEventListener('click', () => {
        if (state.isRecording) {
            if (recognition) recognition.stop();
        } else {
            if (recognition) {
                elements.sourceText.value = '';
                updateCharacterCount();
                recognition.lang = state.config.sourceLang;
                try {
                    recognition.start();
                } catch (e) {
                    console.error('Failed to start speech recognition:', e);
                    showToast('Voice service busy. Try again.');
                }
            } else {
                showToast('Microphone text transcription is not supported in this browser version.');
            }
        }
    });

    // TRANSLATE BINDING (MANUAL EDIT TRIGGER)
    let typingTimer = null;
    elements.sourceText.addEventListener('input', () => {
        updateCharacterCount();
        
        // Auto translate after 1.5 seconds of idle typing
        clearTimeout(typingTimer);
        const textVal = elements.sourceText.value.trim();
        if (textVal) {
            typingTimer = setTimeout(() => {
                triggerTranslation(textVal);
            }, 1500);
        }
    });

    // ACTIONS BINDINGS
    elements.btnClearSource.addEventListener('click', () => {
        elements.sourceText.value = '';
        elements.targetText.value = '';
        updateCharacterCount();
        stopSpeaking();
        showToast('Content cleared.');
    });

    elements.btnListenSource.addEventListener('click', () => {
        const textVal = elements.sourceText.value.trim();
        if (textVal) {
            speakText(textVal, state.config.sourceLang);
        } else {
            showToast('No input text to speak.');
        }
    });

    elements.btnSpeakTranslation.addEventListener('click', () => {
        if (state.isSpeaking) {
            stopSpeaking();
        } else {
            const transText = elements.targetText.value.trim();
            if (transText) {
                speakText(transText, state.config.targetLang);
            } else {
                showToast('No translated text available to speak.');
            }
        }
    });

    elements.btnCopyTranslation.addEventListener('click', () => {
        const transVal = elements.targetText.value.trim();
        if (transVal) {
            navigator.clipboard.writeText(transVal);
            showToast('Translation copied to clipboard.');
        } else {
            showToast('No translation to copy.');
        }
    });

    elements.btnShareTranslation.addEventListener('click', () => {
        const transVal = elements.targetText.value.trim();
        if (transVal && navigator.share) {
            navigator.share({
                title: 'SmartTone Speech Translation',
                text: transVal
            }).catch(console.error);
        } else {
            showToast('Web sharing is not supported by your browser or no translation is available.');
        }
    });

    // VOICE PREVIEW BINDINGS
    elements.btnPreviewSource.addEventListener('click', () => {
        const langCode = elements.selectSourceLang.value;
        const info = LANG_MAP[langCode];
        if (info && info.sample) {
            showToast(`Playing ${info.name} Voice Preview...`);
            speakText(info.sample, langCode);
        }
    });

    elements.btnPreviewTarget.addEventListener('click', () => {
        const langCode = elements.selectTargetLang.value;
        const info = LANG_MAP[langCode];
        if (info && info.sample) {
            showToast(`Playing ${info.name} Voice Preview...`);
            speakText(info.sample, langCode);
        }
    });

    // LANGUAGE SELECT SELECTORS BINDINGS
    elements.selectSourceLang.addEventListener('change', (e) => {
        state.config.sourceLang = e.target.value;
        saveConfig();
        
        // Retranslate if there is already text
        const textVal = elements.sourceText.value.trim();
        if (textVal) {
            triggerTranslation(textVal);
        }
    });

    elements.selectTargetLang.addEventListener('change', (e) => {
        state.config.targetLang = e.target.value;
        saveConfig();
        
        // Retranslate if there is already text
        const textVal = elements.sourceText.value.trim();
        if (textVal) {
            triggerTranslation(textVal);
        }
    });

    // SETTINGS PANEL SLIDER BINDINGS
    elements.btnSettingsToggle.addEventListener('click', () => {
        elements.settingsDrawer.classList.add('open');
        elements.drawerOverlay.classList.add('open');
        populateVoices(); // Dynamic lookup
    });

    const closeDrawer = () => {
        elements.settingsDrawer.classList.remove('open');
        elements.drawerOverlay.classList.remove('open');
    };

    elements.btnSettingsClose.addEventListener('click', closeDrawer);
    elements.drawerOverlay.addEventListener('click', closeDrawer);

    // AI Translation Toggle Slider Action
    elements.toggleAiEngine.addEventListener('change', (e) => {
        state.config.useGemini = e.target.checked;
        saveConfig();
        updateEngineUI();
        
        // RETRANSLATE if text exists
        const textVal = elements.sourceText.value.trim();
        if (textVal) {
            triggerTranslation(textVal);
        }
    });

    elements.geminiApiKeyInput.addEventListener('input', (e) => {
        state.config.geminiKey = e.target.value.trim();
        saveConfig();
    });

    elements.btnToggleKeyVisibility.addEventListener('click', () => {
        const type = elements.geminiApiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
        elements.geminiApiKeyInput.setAttribute('type', type);
        
        const eyeIcon = elements.btnToggleKeyVisibility.querySelector('i');
        if (type === 'text') {
            eyeIcon.setAttribute('data-lucide', 'eye-off');
        } else {
            eyeIcon.setAttribute('data-lucide', 'eye');
        }
        lucide.createIcons();
    });

    elements.selectTtsVoice.addEventListener('change', (e) => {
        state.config.selectedVoiceName = e.target.value;
        saveConfig();
    });

    elements.sliderSpeed.addEventListener('input', (e) => {
        state.config.ttsRate = parseFloat(e.target.value);
        elements.valSpeed.textContent = `${state.config.ttsRate.toFixed(1)}x`;
        saveConfig();
    });

    elements.sliderPitch.addEventListener('input', (e) => {
        state.config.ttsPitch = parseFloat(e.target.value);
        elements.valPitch.textContent = state.config.ttsPitch.toFixed(1);
        saveConfig();
    });

    elements.checkboxAutoplay.addEventListener('change', (e) => {
        state.config.autoplay = e.target.checked;
        saveConfig();
    });

    elements.btnClearHistory.addEventListener('click', () => {
        if (confirm('Are you sure you want to wipe all past translations from history?')) {
            state.history = [];
            localStorage.setItem('smarttone_history', JSON.stringify(state.history));
            renderHistory();
            showToast('History log wiped completely.');
        }
    });

    // Light/Dark Theme Toggling
    elements.btnThemeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        const isLight = document.body.classList.contains('light-mode');
        
        const toggleIcon = document.getElementById('theme-toggle-icon');
        const toggleText = document.getElementById('theme-toggle-text');
        
        if (isLight) {
            toggleIcon.setAttribute('data-lucide', 'moon');
            toggleText.textContent = 'Dark Mode';
            showToast('Switched to premium frosted Light Mode.');
        } else {
            toggleIcon.setAttribute('data-lucide', 'sun');
            toggleText.textContent = 'Light Mode';
            showToast('Switched to slate glass Dark Mode.');
        }
        
        localStorage.setItem('smarttone_theme', isLight ? 'light' : 'dark');
        lucide.createIcons();
    });

    // ----------------------------------------------------------------------
    // 8. ON STARTUP / SYSTEM INITIALIZE
    // ----------------------------------------------------------------------
    
    function init() {
        // Apply saved theme preference on startup
        const savedTheme = localStorage.getItem('smarttone_theme');
        if (savedTheme === 'light') {
            document.body.classList.add('light-mode');
            const toggleIcon = document.getElementById('theme-toggle-icon');
            const toggleText = document.getElementById('theme-toggle-text');
            if (toggleIcon && toggleText) {
                toggleIcon.setAttribute('data-lucide', 'moon');
                toggleText.textContent = 'Dark Mode';
            }
        }

        // Load initial selector selections from state
        elements.selectSourceLang.value = state.config.sourceLang;
        elements.selectTargetLang.value = state.config.targetLang;
        
        elements.toggleAiEngine.checked = state.config.useGemini;
        elements.geminiApiKeyInput.value = state.config.geminiKey;
        
        elements.sliderSpeed.value = state.config.ttsRate;
        elements.valSpeed.textContent = `${state.config.ttsRate.toFixed(1)}x`;
        
        elements.sliderPitch.value = state.config.ttsPitch;
        elements.valPitch.textContent = state.config.ttsPitch.toFixed(1);
        
        elements.checkboxAutoplay.checked = state.config.autoplay;

        updateEngineUI();
        renderHistory();
        updateCharacterCount();

        // Pre-unlock the global audio player on first user interaction to bypass autoplay restrictions
        const unlockAudio = () => {
            if (state.audioPlayer && (!state.audioPlayer.src || state.audioPlayer.src.startsWith('data:'))) {
                // Play a tiny silent base64 WAV file to unlock audio context
                state.audioPlayer.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAAA';
                state.audioPlayer.play()
                    .then(() => {
                        console.log('Global Audio Player unlocked successfully.');
                        if (state.audioPlayer.src.startsWith('data:')) {
                            state.audioPlayer.pause();
                            state.audioPlayer.src = '';
                        }
                    })
                    .catch(err => {
                        console.warn('Audio pre-unlock gesture handler completed.', err);
                    });
            }
            // Remove listeners immediately after first interaction (using capture phase to intercept early)
            document.removeEventListener('click', unlockAudio, true);
            document.removeEventListener('keydown', unlockAudio, true);
            document.removeEventListener('touchstart', unlockAudio, true);
        };

        document.addEventListener('click', unlockAudio, true);
        document.addEventListener('keydown', unlockAudio, true);
        document.addEventListener('touchstart', unlockAudio, true);
        
        // Welcome notification message to introduce design
        setTimeout(() => {
            showToast('Welcome to SmartTone AI Voice Translator. Speak, translate, and listen!');
        }, 800);
    }

    init();
});
