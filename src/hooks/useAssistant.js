import React, { useState, useEffect, useRef, useCallback } from 'react';
import { CONFIG } from '../config';

/**
 * useAssistant Logic Hook (V18 - Robot Brain Mode)
 * AI Robot Dimag: Auto-boot, Wake Word "Hey APSIS", Auto Re-listen, Error Recovery, Never Stops.
 */

// --- AUDIO CONTEXT UNLOCK (Fix autoplay policy) ---
let audioUnlocked = false;
const unlockAudio = () => {
    if (audioUnlocked) return;
    // Create and play a silent audio to unlock
    const silentAudio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA');
    silentAudio.volume = 0.01;
    silentAudio.play().then(() => {
        audioUnlocked = true;
        console.log('🔓 Audio unlocked!');
    }).catch(() => {
        console.log('⚠️ Audio still locked, will retry on next click');
    });
};

// Unlock audio on ANY user interaction
if (typeof window !== 'undefined') {
    ['click', 'touchstart', 'keydown'].forEach(event => {
        document.addEventListener(event, unlockAudio, { once: true });
    });
}

// --- INDIAN LANGUAGE DETECTION ---
const INDIAN_LANGUAGE_PATTERNS = {
    // Script-based detection (Unicode ranges)
    tamil: /[\u0B80-\u0BFF]/, // தமிழ்
    telugu: /[\u0C00-\u0C7F]/, // తెలుగు
    gujarati: /[\u0A80-\u0AFF]/, // ગુજરાતી
    kannada: /[\u0C80-\u0CFF]/, // ಕನ್ನಡ
    malayalam: /[\u0D00-\u0D7F]/, // മലയാളം
    bengali: /[\u0980-\u09FF]/, // বাংলা
    punjabi: /[\u0A00-\u0A7F]/, // ਪੰਜਾਬੀ
    odia: /[\u0B00-\u0B7F]/, // ଓଡ଼ିଆ
    marathi: /[\u0900-\u097F].*(?:आहे|नाही|काय|मला|तुम्ही)/, // मराठी (Devanagari + Marathi words)
    hindi: /[\u0900-\u097F]/, // हिंदी (Devanagari)
};

// Word-based detection for romanized Indian languages
const INDIAN_LANGUAGE_WORDS = {
    tamil: ['naan', 'enna', 'vanakkam', 'nalla', 'irukku', 'sollu', 'podu', 'inga', 'anga', 'romba'],
    telugu: ['nenu', 'meeru', 'undi', 'ledu', 'chala', 'bagundi', 'ela', 'ikkada', 'akkada'],
    gujarati: ['kem', 'cho', 'chhe', 'nathi', 'tamne', 'mane', 'mari', 'tamari', 'ketlu'],
    kannada: ['nanu', 'ninna', 'hege', 'illi', 'alli', 'channagi', 'ide', 'illa'],
    malayalam: ['njan', 'ningal', 'enthu', 'evide', 'nalla', 'undu', 'illa', 'sheriyanu'],
    bengali: ['ami', 'tumi', 'apni', 'kemon', 'ache', 'nei', 'kothay', 'ekhane'],
    punjabi: ['ki', 'haal', 'tussi', 'main', 'kiddan', 'theek', 'nahi', 'bahut'],
    marathi: ['mi', 'tu', 'tumhi', 'kaay', 'aahe', 'nahi', 'kasa', 'kashi', 'ithe'],
    hindi: ['kya', 'hai', 'nahi', 'kaise', 'kab', 'kyun', 'mujhe', 'tumhe', 'acha', 'theek', 'bolo', 'suno', 'batao', 'haan', 'na', 'mera', 'tera', 'kuch', 'kaisa', 'kaisi', 'abhi', 'baad', 'pehle', 'yaar', 'arre', 'accha', 'lagao', 'chala', 'bajao', 'sunao', 'dikha', 'mausam', 'gaana', 'song', 'news', 'time', 'joke', 'bata', 'kar', 'de', 'do', 'lo', 'raha', 'rahi', 'rahe', 'hoon', 'hun', 'bol', 'sun', 'dekh', 'jaa', 'aa', 'le', 'pe', 'me', 'ko', 'se', 'ka', 'ki', 'ke']
};

const detectLanguage = (text) => {
    // First check for native scripts
    for (const [lang, pattern] of Object.entries(INDIAN_LANGUAGE_PATTERNS)) {
        if (pattern.test(text)) {
            console.log(`🌐 Detected language (script): ${lang}`);
            return lang;
        }
    }

    // Then check for romanized words
    const lower = text.toLowerCase();
    for (const [lang, words] of Object.entries(INDIAN_LANGUAGE_WORDS)) {
        const matches = words.filter(w => lower.includes(w)).length;
        // For Hindi, be more sensitive (1 match is enough)
        if (lang === 'hindi' && matches >= 1) {
            console.log(`🌐 Detected language (words): ${lang}`);
            return lang;
        }
        if (matches >= 2) {
            console.log(`🌐 Detected language (words): ${lang}`);
            return lang;
        }
    }

    // Default to English if no Indian language detected
    return 'english';
};

// --- MOOD DETECTION ENGINE ---
const MOOD_KEYWORDS = {
    sad: ['sad', 'dukhi', 'cry', 'rona', 'upset', 'depressed', 'lonely', 'akela', 'miss', 'yaad', 'broken', 'heartbreak', 'tanha', 'hurt', 'pain', 'dard'],
    happy: ['happy', 'khush', 'great', 'amazing', 'awesome', 'fantastic', 'mast', 'mazaa', 'wonderful', 'love', 'pyaar', 'best', 'excellent'],
    excited: ['excited', 'party', 'celebrate', 'josh', 'hype', 'woohoo', 'yeah', 'lets go', 'dhamaal', 'rock', 'fire', 'lit'],
    angry: ['angry', 'gussa', 'hate', 'nafrat', 'irritated', 'annoyed', 'frustrated', 'chidh', 'pagal'],
    calm: ['relax', 'shant', 'peace', 'calm', 'chill', 'soothing', 'meditation', 'sleep', 'neend', 'aram']
};

const detectMood = (text) => {
    const lower = text.toLowerCase();
    let bestMood = 'neutral';
    let bestScore = 0;
    for (const [mood, keywords] of Object.entries(MOOD_KEYWORDS)) {
        const score = keywords.filter(kw => lower.includes(kw)).length;
        if (score > bestScore) { bestScore = score; bestMood = mood; }
    }
    return bestMood;
};

// --- VOICE PARAMS BY MOOD ---
const MOOD_VOICE = {
    sad: { rate: 0.85, pitch: 0.8 },
    happy: { rate: 1.1, pitch: 1.15 },
    excited: { rate: 1.2, pitch: 1.25 },
    angry: { rate: 1.0, pitch: 0.9 },
    calm: { rate: 0.9, pitch: 0.95 },
    neutral: { rate: 1.0, pitch: 1.0 }
};

// --- PERSISTENT MEMORY HELPERS ---
const STORAGE_KEY = 'apsis_memory';
const CONVERSATION_LOG_KEY = 'apsis_conversation_log';

const loadPersistentMemory = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : { chatHistory: [], favorites: [], songHistory: [], userName: 'Praveen' };
    } catch { return { chatHistory: [], favorites: [], songHistory: [], userName: 'Praveen' }; }
};
const savePersistentMemory = (data) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { }
};

// --- CONVERSATION LOG: Save conversations with dates ---
const loadConversationLog = () => {
    try {
        const raw = localStorage.getItem(CONVERSATION_LOG_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
};

const saveToConversationLog = (userMsg, aiMsg) => {
    try {
        const log = loadConversationLog();
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

        // Find today's entry or create new
        let todayEntry = log.find(entry => entry.date === today);
        if (!todayEntry) {
            todayEntry = { date: today, conversations: [] };
            log.unshift(todayEntry); // Add at beginning
        }

        // Add conversation
        todayEntry.conversations.push({
            time,
            user: userMsg,
            ai: aiMsg.substring(0, 200) // Truncate long responses
        });

        // Keep only last 7 days
        const recentLog = log.slice(0, 7);
        localStorage.setItem(CONVERSATION_LOG_KEY, JSON.stringify(recentLog));
    } catch (e) { console.error('Failed to save conversation log:', e); }
};

const getYesterdayConversations = () => {
    try {
        const log = loadConversationLog();
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        const entry = log.find(e => e.date === yesterdayStr);
        return entry ? entry.conversations : [];
    } catch { return []; }
};

const getRecentConversationsSummary = () => {
    try {
        const log = loadConversationLog();
        if (log.length === 0) return '';

        let summary = 'PREVIOUS CONVERSATIONS:\n';
        log.slice(0, 3).forEach(entry => {
            const dateLabel = entry.date === new Date().toISOString().split('T')[0] ? 'Today'
                : entry.date === new Date(Date.now() - 86400000).toISOString().split('T')[0] ? 'Yesterday'
                    : entry.date;
            summary += `\n[${dateLabel}]:\n`;
            entry.conversations.slice(-5).forEach(c => {
                summary += `- User: ${c.user.substring(0, 50)}... AI: ${c.ai.substring(0, 50)}...\n`;
            });
        });
        return summary;
    } catch { return ''; }
};

// --- REMINDER HELPERS ---
const REMINDER_STORAGE_KEY = 'apsis_reminders';
const loadReminders = () => {
    try {
        const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
        const reminders = raw ? JSON.parse(raw) : [];
        return reminders.filter(r => r.triggerTime > Date.now()); // Remove expired
    } catch { return []; }
};
const saveReminders = (reminders) => {
    try { localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(reminders)); } catch { }
};

// --- NOTES/TODO STORAGE ---
const NOTES_STORAGE_KEY = 'apsis_notes';
const loadNotes = () => {
    try {
        const raw = localStorage.getItem(NOTES_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
};
const saveNotes = (notes) => {
    try { localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes)); } catch { }
};

// --- TIMER STORAGE ---
const TIMER_STORAGE_KEY = 'apsis_timers';
const loadTimers = () => {
    try {
        const raw = localStorage.getItem(TIMER_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
};
const saveTimers = (timers) => {
    try { localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timers)); } catch { }
};

// --- PARSE TIMER FROM TEXT ---
const parseTimer = (text) => {
    const lower = text.toLowerCase();
    // Match "5 minute timer", "timer for 10 minutes", "alarm 7 baje"
    const timerMatch = lower.match(/(\d+)\s*(minute|min|second|sec|hour|ghante?|mint)\s*(?:ka\s*)?(?:timer|alarm)?/);
    if (timerMatch) {
        const amount = parseInt(timerMatch[1]);
        const unit = timerMatch[2];
        let ms = amount * 60000;
        if (unit.match(/hour|ghante?/)) ms = amount * 3600000;
        else if (unit.match(/sec/)) ms = amount * 1000;
        return { ms, amount, unit };
    }
    return null;
};

// --- CALCULATOR: Parse and solve math ---
const calculateMath = (text) => {
    const lower = text.toLowerCase();
    // Extract numbers and operations
    const mathPatterns = [
        /(\d+(?:\.\d+)?)\s*(?:plus|\+|aur|jama)\s*(\d+(?:\.\d+)?)/i,
        /(\d+(?:\.\d+)?)\s*(?:minus|-|kam|ghata)\s*(\d+(?:\.\d+)?)/i,
        /(\d+(?:\.\d+)?)\s*(?:multiply|times|x|×|guna|into)\s*(\d+(?:\.\d+)?)/i,
        /(\d+(?:\.\d+)?)\s*(?:divide|÷|\/|bata|割)\s*(\d+(?:\.\d+)?)/i,
        /(\d+(?:\.\d+)?)\s*(?:percent|%|pratishat)\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/i,
        /(?:square root|sqrt|varg mul)\s*(?:of|ka)?\s*(\d+(?:\.\d+)?)/i,
        /(\d+(?:\.\d+)?)\s*(?:square|varg|ka varg)/i,
        /(\d+(?:\.\d+)?)\s*(?:power|raised to|ki power)\s*(\d+(?:\.\d+)?)/i,
    ];

    // Plus
    let match = lower.match(/(\d+(?:\.\d+)?)\s*(?:plus|\+|aur|jama)\s*(\d+(?:\.\d+)?)/);
    if (match) return { result: parseFloat(match[1]) + parseFloat(match[2]), operation: 'addition' };

    // Minus
    match = lower.match(/(\d+(?:\.\d+)?)\s*(?:minus|-|kam|ghata)\s*(\d+(?:\.\d+)?)/);
    if (match) return { result: parseFloat(match[1]) - parseFloat(match[2]), operation: 'subtraction' };

    // Multiply
    match = lower.match(/(\d+(?:\.\d+)?)\s*(?:multiply|times|x|×|guna|into)\s*(\d+(?:\.\d+)?)/);
    if (match) return { result: parseFloat(match[1]) * parseFloat(match[2]), operation: 'multiplication' };

    // Divide
    match = lower.match(/(\d+(?:\.\d+)?)\s*(?:divide|÷|\/|bata)\s*(\d+(?:\.\d+)?)/);
    if (match) {
        const divisor = parseFloat(match[2]);
        if (divisor === 0) return { result: 'Cannot divide by zero', operation: 'error' };
        return { result: parseFloat(match[1]) / divisor, operation: 'division' };
    }

    // Percentage
    match = lower.match(/(\d+(?:\.\d+)?)\s*(?:percent|%|pratishat)\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/);
    if (match) return { result: (parseFloat(match[1]) / 100) * parseFloat(match[2]), operation: 'percentage' };

    // Square root
    match = lower.match(/(?:square root|sqrt|varg mul)\s*(?:of|ka)?\s*(\d+(?:\.\d+)?)/);
    if (match) return { result: Math.sqrt(parseFloat(match[1])), operation: 'square root' };

    // Square
    match = lower.match(/(\d+(?:\.\d+)?)\s*(?:square|varg|ka varg)/);
    if (match) return { result: Math.pow(parseFloat(match[1]), 2), operation: 'square' };

    // Power
    match = lower.match(/(\d+(?:\.\d+)?)\s*(?:power|raised to|ki power)\s*(\d+(?:\.\d+)?)/);
    if (match) return { result: Math.pow(parseFloat(match[1]), parseFloat(match[2])), operation: 'power' };

    // Simple "what is X * Y" or "X kitna hai"
    match = lower.match(/(\d+)\s*[\*x×]\s*(\d+)/);
    if (match) return { result: parseFloat(match[1]) * parseFloat(match[2]), operation: 'multiplication' };

    match = lower.match(/(\d+)\s*[\+]\s*(\d+)/);
    if (match) return { result: parseFloat(match[1]) + parseFloat(match[2]), operation: 'addition' };

    match = lower.match(/(\d+)\s*[\-]\s*(\d+)/);
    if (match) return { result: parseFloat(match[1]) - parseFloat(match[2]), operation: 'subtraction' };

    match = lower.match(/(\d+)\s*[\/÷]\s*(\d+)/);
    if (match) return { result: parseFloat(match[1]) / parseFloat(match[2]), operation: 'division' };

    return null;
};

// --- PARSE REMINDER FROM TEXT ---
const parseReminder = (text) => {
    const lower = text.toLowerCase();
    // Match patterns like "remind me in 10 minutes about coffee" or "5 minute baad yaad dilana chai"
    const enMatch = lower.match(/(?:remind|reminder|yaad dilana|yaad dila)\s*(?:me\s*)?(?:in\s*)?(\d+)\s*(minute|min|hour|second|sec|ghante?|mint)/);
    if (!enMatch) return null;

    const amount = parseInt(enMatch[1]);
    const unit = enMatch[2];
    let ms = amount * 60000; // default minutes
    if (unit.match(/hour|ghante?/)) ms = amount * 3600000;
    else if (unit.match(/sec/)) ms = amount * 1000;

    // Extract "about/for/ke liye" reason
    const reasonMatch = text.match(/(?:about|for|ke liye|ka|ki)\s+(.+)/i);
    const reason = reasonMatch ? reasonMatch[1].trim() : 'your reminder';

    return { ms, reason, amount, unit };
};

// --- TIME GREETING ---
const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 5) return "It's late night, Praveen";
    if (hour < 12) return "Good Morning, Praveen";
    if (hour < 17) return "Good Afternoon, Praveen";
    if (hour < 21) return "Good Evening, Praveen";
    return "Good Night, Praveen";
};

const getBootWelcomeMessage = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning Praveen. Main APSIS online hoon. Mujhse baat karne ke liye sirf Hey ya Hello bolo.';
    if (hour < 17) return 'Good afternoon Praveen. Main APSIS ready hoon. Start karne ke liye Hey ya Hello bolo.';
    if (hour < 21) return 'Good evening Praveen. Main APSIS yahin hoon. Baat shuru karne ke liye Hey ya Hello bolo.';
    return 'Good night Praveen. Main APSIS active hoon. Jab chaaho Hey ya Hello bolkar baat shuru karo.';
};

export const useAssistant = () => {
    const [persistedMem] = useState(() => loadPersistentMemory());

    const [state, setState] = useState(() => ({
        isActive: false, isAwake: false, isListening: false, isThinking: false, isSpeaking: false,
        transcript: '', response: '', error: null, mode: 'standby', listenLang: 'en-IN',
        currentSong: null,
        volume: 100, voiceRate: 1.0,
        reminders: loadReminders(),
        mood: 'neutral',
        proactiveMsg: null
    }));

    const memoryRef = useRef(persistedMem.chatHistory || []);
    const persistRef = useRef(persistedMem);
    const recognitionRef = useRef(null);
    const synthRef = useRef(window.speechSynthesis);
    const silenceTimerRef = useRef(null);
    const activeRef = useRef(false);
    const awakeRef = useRef(false);

    // --- MOBILE DETECTION: Mic stays OFF on mobile until user taps ---
    const isMobileRef = useRef(/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent));
    const isSpeakingRef = useRef(false);
    const isThinkingRef = useRef(false);
    const lastRestartRef = useRef(0);
    const reminderTimersRef = useRef([]);
    const proactiveTimerRef = useRef(null);
    const micRetryRef = useRef(null);  // Auto-retry timer for mic recovery
    const bootedRef = useRef(false);   // Ensure single auto-boot
    const speakFnRef = useRef(null);   // Hold speak function for use before it's defined
    const lastSpeakEndRef = useRef(0); // Cooldown: when AI last stopped speaking
    const lastProcessedRef = useRef({ text: '', at: 0 }); // Prevent duplicate command execution
    const aiResponseCacheRef = useRef(new Map()); // Cache for repeat queries
    const ytSearchCacheRef = useRef(new Map()); // Cache YouTube search results
    const thinkingTimeoutRef = useRef(null); // Auto-reset thinking state if stuck
    const aiFailureCountRef = useRef(0); // Track consecutive AI failures
    const micBlockedRef = useRef(false); // Stop endless retry when permission is denied
    const pendingCommandRef = useRef(null); // Confirmation gate for uncertain commands during song
    const lastBotSpeechRef = useRef({ text: '', at: 0 }); // Echo suppression: last spoken AI text
    const pendingSpeechRef = useRef(null); // Queue speech until browser audio is unlocked by user interaction

    const updateState = (updates) => setState(prev => ({ ...prev, ...updates }));

    const normalizeEchoText = useCallback((text) => {
        return String(text || '')
            .toLowerCase()
            .replace(/\[.*?\]/g, ' ')
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }, []);

    const isLikelySelfEcho = useCallback((heardText) => {
        const heard = normalizeEchoText(heardText);
        const said = lastBotSpeechRef.current.text;
        if (!heard || !said) return false;

        const ageMs = Date.now() - lastBotSpeechRef.current.at;
        if (ageMs > 14000) return false;

        // Direct containment catches most TTS pickup cases quickly
        if ((heard.length >= 8 && said.includes(heard)) || (said.length >= 8 && heard.includes(said))) {
            return true;
        }

        // Token overlap for partial ASR transcripts
        const heardTokens = new Set(heard.split(' ').filter(t => t.length > 2));
        const saidTokens = new Set(said.split(' ').filter(t => t.length > 2));
        if (heardTokens.size === 0 || saidTokens.size === 0) return false;

        let common = 0;
        heardTokens.forEach((t) => { if (saidTokens.has(t)) common++; });
        const overlap = common / Math.max(heardTokens.size, 1);
        return overlap >= 0.7;
    }, [normalizeEchoText]);

    const handleMicUnavailable = useCallback((message, errorCode = null) => {
        console.warn('🎤 Mic unavailable:', message, errorCode || '');
        updateState({
            error: errorCode,
            response: message,
            isAwake: false,
            mode: 'standby'
        });
        awakeRef.current = false;
    }, []);

    const ensureMicPermission = useCallback(async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return true;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
            return true;
        } catch (err) {
            micBlockedRef.current = true;
            handleMicUnavailable(
                'Mic permission blocked hai. Browser me microphone Allow karo, fir mic button dabao.',
                'mic-permission-denied'
            );
            return false;
        }
    }, [handleMicUnavailable]);

    const withTimeout = async (promiseFactory, timeoutMs = 10000) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            return await promiseFactory(controller.signal);
        } finally {
            clearTimeout(timeoutId);
        }
    };

    const fetchWithRetry = async (url, options = {}, retries = 1, timeoutMs = 10000) => {
        let lastErr = null;
        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                const response = await withTimeout(
                    (signal) => fetch(url, { ...options, signal }),
                    timeoutMs
                );
                if (!response.ok && attempt < retries && response.status >= 500) {
                    await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
                    continue;
                }
                return response;
            } catch (err) {
                lastErr = err;
                if (attempt < retries) {
                    await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
                }
            }
        }
        throw lastErr || new Error('Request failed');
    };

    // --- PRELOAD VOICES on mount ---
    useEffect(() => {
        const loadVoices = () => {
            const voices = synthRef.current.getVoices();
            console.log('🎤 Loaded', voices.length, 'voices');
        };
        loadVoices();
        synthRef.current.onvoiceschanged = loadVoices;
    }, []);

    // --- AUTOPLAY POLICY GUARD: flush pending speech after first user interaction ---
    useEffect(() => {
        const flushPendingSpeech = () => {
            unlockAudio();
            setTimeout(() => {
                if (!audioUnlocked) return;
                if (!pendingSpeechRef.current || !speakFnRef.current) return;
                const queued = pendingSpeechRef.current;
                pendingSpeechRef.current = null;
                speakFnRef.current(queued.text, queued.mood);
            }, 120);
        };

        window.addEventListener('click', flushPendingSpeech);
        window.addEventListener('touchstart', flushPendingSpeech);
        window.addEventListener('keydown', flushPendingSpeech);
        return () => {
            window.removeEventListener('click', flushPendingSpeech);
            window.removeEventListener('touchstart', flushPendingSpeech);
            window.removeEventListener('keydown', flushPendingSpeech);
        };
    }, []);

    const setListenLang = (lang) => {
        updateState({ listenLang: lang });
        if (activeRef.current) stopMic();
    };

    // --- PERSISTENT MEMORY: Save on every update ---
    const persistMemory = useCallback(() => {
        persistRef.current.chatHistory = memoryRef.current;
        savePersistentMemory(persistRef.current);
    }, []);

    // --- REMINDER ENGINE ---
    const addReminder = useCallback((ms, reason) => {
        const reminder = {
            id: Date.now(),
            reason,
            triggerTime: Date.now() + ms,
            createdAt: Date.now()
        };

        setState(prev => {
            const updated = [...prev.reminders, reminder];
            saveReminders(updated);
            return { ...prev, reminders: updated };
        });

        // Set the actual timer
        const timerId = setTimeout(() => {
            // Remove from state
            setState(prev => {
                const updated = prev.reminders.filter(r => r.id !== reminder.id);
                saveReminders(updated);
                return { ...prev, reminders: updated };
            });
            // Speak the reminder
            if (activeRef.current && speakFnRef.current) {
                const msg = `Praveen! Reminder: ${reason}`;
                updateState({ response: msg, proactiveMsg: msg });
                speakFnRef.current(msg);
            }
        }, ms);
        reminderTimersRef.current.push(timerId);

        return reminder;
    }, []);

    const dismissReminder = useCallback((id) => {
        setState(prev => {
            const updated = prev.reminders.filter(r => r.id !== id);
            saveReminders(updated);
            return { ...prev, reminders: updated };
        });
    }, []);

    // --- RESTORE REMINDERS ON MOUNT ---
    useEffect(() => {
        const existing = loadReminders();
        existing.forEach(r => {
            const remaining = r.triggerTime - Date.now();
            if (remaining > 0) {
                const timerId = setTimeout(() => {
                    setState(prev => {
                        const updated = prev.reminders.filter(rem => rem.id !== r.id);
                        saveReminders(updated);
                        return { ...prev, reminders: updated };
                    });
                    if (activeRef.current && speakFnRef.current) {
                        const msg = `Praveen! Reminder: ${r.reason}`;
                        updateState({ response: msg, proactiveMsg: msg });
                        speakFnRef.current(msg);
                    }
                }, remaining);
                reminderTimersRef.current.push(timerId);
            }
        });
        return () => reminderTimersRef.current.forEach(t => clearTimeout(t));
    }, []);

    // --- PROACTIVE NOTIFICATIONS ---
    useEffect(() => {
        if (!state.isActive) return;

        // Proactive greeting on first boot
        const greeting = getTimeGreeting();
        const hour = new Date().getHours();
        let suggestion = '';
        if (hour >= 6 && hour < 9) suggestion = " How about some morning music to start your day?";
        else if (hour >= 21) suggestion = " Want me to play something relaxing before bed?";
        else if (hour >= 12 && hour < 14) suggestion = " Need a break? I can play some chill music.";

        if (state.isActive && !state.response) {
            updateState({ response: `${greeting}!${suggestion}`, proactiveMsg: `${greeting}!${suggestion}` });
        }

        return () => { if (proactiveTimerRef.current) clearTimeout(proactiveTimerRef.current); };
    }, [state.isActive]);

    // --- YOUTUBE MUSIC ENGINE (v9) - Full Songs! ---
    // ============================================================
    // 🎵 INTELLIGENT MUSIC SEARCH AGENT
    // ============================================================

    // --- STEP 1: Filler words to remove from user input ---
    const FILLER_WORDS = [
        'play', 'please', 'song', 'music', 'gaana', 'listen', 'start', 
        'bajao', 'sunao', 'chalo', 'the', 'a', 'an', 'mujhe', 'muje',
        'can you', 'could you', 'would you', 'i want', 'i wanna',
        'play the song', 'play song', 'play me', 'put on', 'turn on',
        'suna do', 'baja do', 'lagao', 'laga do', 'chalao', 'chala do',
        'please play', 'kindly play', 'just play', 'now play'
    ];

    // --- STEP 2: Phonetic corrections for speech recognition errors ---
    const PHONETIC_MAP = {
        // Vowel sounds
        'sanma': 'sanam', 'sanaam': 'sanam', 'sanm': 'sanam',
        'lambiyan': 'lambiya', 'lambiya': 'lambiyan',
        'meria': 'mereya', 'meriya': 'mereya', 'maria': 'mereya',
        'jan': 'jaan', 'jaan': 'jaan',
        'dil': 'dil', 'dill': 'dil',
        'tera': 'tera', 'tere': 'tere', 'terea': 'tera',
        'mera': 'mera', 'mere': 'mere', 'merea': 'mera',
        'ho': 'ho', 'hoo': 'ho', 'hu': 'ho',
        'hai': 'hai', 'he': 'hai', 'hay': 'hai',
        'na': 'na', 'naa': 'na',
        'ja': 'ja', 'jaa': 'ja',
        'aa': 'aa', 'aaa': 'aa', 'a': 'aa',
        'bhi': 'bhi', 'bee': 'bhi', 'bi': 'bhi',
        // Consonants
        'argit': 'arijit', 'arigit': 'arijit', 'arjit': 'arijit',
        'atif': 'atif', 'aatif': 'atif',
        'asalam': 'aslam', 'aslaam': 'aslam',
        'nusrat': 'nusrat', 'nusart': 'nusrat',
        'shreya': 'shreya', 'shriya': 'shreya', 'shrea': 'shreya',
        'anu': 'anu', 'annu': 'anu',
        'kumar': 'kumar', 'kumaar': 'kumar',
        'kishore': 'kishore', 'kishor': 'kishore',
        'lata': 'lata', 'lataa': 'lata',
        'mukesh': 'mukesh', 'muksh': 'mukesh',
    };

    // --- STEP 3: Song spelling corrections dictionary ---
    const SONG_CORRECTIONS = {
        // Common misspellings → Correct song name
        'aa bhi ja sanma': 'Aa Bhi Ja Sanam',
        'aa bhi jaa sanma': 'Aa Bhi Ja Sanam',
        'aabhi ja sanam': 'Aa Bhi Ja Sanam',
        'abhi ja sanam': 'Aa Bhi Ja Sanam',
        'aa bhi ja sanam': 'Aa Bhi Ja Sanam',
        'tum hi ho': 'Tum Hi Ho',
        'tumhi ho': 'Tum Hi Ho',
        'tum hee ho': 'Tum Hi Ho',
        'tum he ho': 'Tum Hi Ho',
        'channa meria': 'Channa Mereya',
        'channa meriya': 'Channa Mereya',
        'chana mereya': 'Channa Mereya',
        'chana maria': 'Channa Mereya',
        'kesariya': 'Kesariya',
        'kesaria': 'Kesariya',
        'kasariya': 'Kesariya',
        'kasaria': 'Kesariya',
        'rataan lambiyan': 'Raataan Lambiyan',
        'ratan lambiyan': 'Raataan Lambiyan',
        'raatan lambiya': 'Raataan Lambiyan',
        'ratan lambiya': 'Raataan Lambiyan',
        'tera ban jaunga': 'Tera Ban Jaunga',
        'tera baan jaunga': 'Tera Ban Jaunga',
        'tera ban jauga': 'Tera Ban Jaunga',
        'tujhe kitna chahne': 'Tujhe Kitna Chahne Lage',
        'tujhe kitna chahane': 'Tujhe Kitna Chahne Lage',
        'tujhe kitna chahne lage': 'Tujhe Kitna Chahne Lage',
        'badtameez dil': 'Badtameez Dil',
        'badtamiz dil': 'Badtameez Dil',
        'badtmiz dil': 'Badtameez Dil',
        'soch na sake': 'Soch Na Sake',
        'sochna sake': 'Soch Na Sake',
        'soch na sako': 'Soch Na Sake',
        'pehla nasha': 'Pehla Nasha',
        'pahla nasha': 'Pehla Nasha',
        'pehela nasha': 'Pehla Nasha',
        'phela nasha': 'Pehla Nasha',
        'kal ho na ho': 'Kal Ho Naa Ho',
        'kal ho naho': 'Kal Ho Naa Ho',
        'kal hona ho': 'Kal Ho Naa Ho',
        'dil diyan gallan': 'Dil Diyan Gallan',
        'dil diya galla': 'Dil Diyan Gallan',
        'dil diya gallan': 'Dil Diyan Gallan',
        'hawayein': 'Hawayein',
        'hawayen': 'Hawayein',
        'hawaye': 'Hawayein',
        'havaein': 'Hawayein',
        'dilbar': 'Dilbar',
        'dilbaar': 'Dilbar',
        'bekhayali': 'Bekhayali',
        'bekhyali': 'Bekhayali',
        'be khayali': 'Bekhayali',
        'bekhyaali': 'Bekhayali',
        'apna bana le': 'Apna Bana Le',
        'apana bana le': 'Apna Bana Le',
        'apna banale': 'Apna Bana Le',
        'ghungroo': 'Ghungroo',
        'ghungru': 'Ghungroo',
        'ghungroo song': 'Ghungroo',
        'maan meri jaan': 'Maan Meri Jaan',
        'man meri jan': 'Maan Meri Jaan',
        'man meri jaan': 'Maan Meri Jaan',
        'maan meri jan': 'Maan Meri Jaan',
        'shayad': 'Shayad',
        'shaayad': 'Shayad',
        'sayad': 'Shayad',
        'lag ja gale': 'Lag Ja Gale',
        'lag jaa gale': 'Lag Ja Gale',
        'lagja gale': 'Lag Ja Gale',
        'lag ja gaale': 'Lag Ja Gale',
        'tere bin': 'Tere Bin',
        'tere been': 'Tere Bin',
        'tere bina': 'Tere Bin',
        'tera mera rishta': 'Tera Mera Rishta',
        'tera mera rista': 'Tera Mera Rishta',
        'kabira': 'Kabira',
        'kabeera': 'Kabira',
        'kabir': 'Kabira',
        'ilahi': 'Ilahi',
        'elahi': 'Ilahi',
        'ilaahi': 'Ilahi',
        'tum se hi': 'Tum Se Hi',
        'tumse hi': 'Tum Se Hi',
        'tumsehi': 'Tum Se Hi',
        'sanam re': 'Sanam Re',
        'sanaam re': 'Sanam Re',
        'sanam teri kasam': 'Sanam Teri Kasam',
        'sanaam teri kasam': 'Sanam Teri Kasam',
        'sawaariya': 'Saawariya',
        'sawariya': 'Saawariya',
        'savariya': 'Saawariya',
        'pee loon': 'Pee Loon',
        'peeloon': 'Pee Loon',
        'pi loon': 'Pee Loon',
        'ae dil hai mushkil': 'Ae Dil Hai Mushkil',
        'dil hai mushkil': 'Ae Dil Hai Mushkil',
        'aye dil hai mushkil': 'Ae Dil Hai Mushkil',
        'bolna': 'Bolna',
        'bol na': 'Bolna',
        'bolo na': 'Bolna',
        'galliyan': 'Galliyan',
        'galiyan': 'Galliyan',
        'galliya': 'Galliyan',
        'galiaan': 'Galliyan',
        'sun saathiya': 'Sun Saathiya',
        'sun sathiya': 'Sun Saathiya',
        'sunsathiya': 'Sun Saathiya',
        'sun sathya': 'Sun Saathiya',
        'maahi ve': 'Maahi Ve',
        'mahi ve': 'Maahi Ve',
        'mahive': 'Maahi Ve',
        'mahi way': 'Maahi Ve',
        // More popular songs
        'tere naam': 'Tere Naam',
        'tere name': 'Tere Naam',
        'chaiyya chaiyya': 'Chaiyya Chaiyya',
        'chhaiya chhaiya': 'Chaiyya Chaiyya',
        'kuch kuch hota hai': 'Kuch Kuch Hota Hai',
        'kuch kuch hota he': 'Kuch Kuch Hota Hai',
        'mere mehboob qayamat': 'Mere Mehboob Qayamat Hogi',
        'mere mahboob qayamat': 'Mere Mehboob Qayamat Hogi',
        'ek villain': 'Ek Villain',
        'ek villan': 'Ek Villain',
        'deewana': 'Deewana',
        'diwana': 'Deewana',
        'deewane': 'Deewana',
        'o sanam': 'O Sanam',
        'oh sanam': 'O Sanam',
        'tujhe dekha': 'Tujhe Dekha To',
        'tujhe dekha to': 'Tujhe Dekha To',
        'gerua': 'Gerua',
        'gerva': 'Gerua',
        'jeruwa': 'Gerua',
        'ishq wala love': 'Ishq Wala Love',
        'ishq vala love': 'Ishq Wala Love',
        'ishqwala love': 'Ishq Wala Love',
        'baarish': 'Baarish',
        'barish': 'Baarish',
        'barsh': 'Baarish',
    };

    // --- STEP 4: Song to Movie/Singer mapping for query expansion ---
    const SONG_CONTEXT = {
        'kesariya': { movie: 'Brahmastra', singer: 'Arijit Singh' },
        'tum hi ho': { movie: 'Aashiqui 2', singer: 'Arijit Singh' },
        'channa mereya': { movie: 'Ae Dil Hai Mushkil', singer: 'Arijit Singh' },
        'raataan lambiyan': { movie: 'Shershaah', singer: 'Jubin Nautiyal' },
        'maan meri jaan': { movie: '', singer: 'King' },
        'aa bhi ja sanam': { movie: '', singer: 'Sonu Nigam' },
        'pehla nasha': { movie: 'Jo Jeeta Wohi Sikandar', singer: 'Udit Narayan' },
        'kal ho naa ho': { movie: 'Kal Ho Naa Ho', singer: 'Sonu Nigam' },
        'bekhayali': { movie: 'Kabir Singh', singer: 'Sachet Tandon' },
        'lag ja gale': { movie: 'Woh Kaun Thi', singer: 'Lata Mangeshkar' },
        'kabira': { movie: 'Yeh Jawaani Hai Deewani', singer: 'Arijit Singh' },
        'ilahi': { movie: 'Yeh Jawaani Hai Deewani', singer: 'Arijit Singh' },
        'hawayein': { movie: 'Jab Harry Met Sejal', singer: 'Arijit Singh' },
        'apna bana le': { movie: 'Bhediya', singer: 'Arijit Singh' },
        'shayad': { movie: 'Love Aaj Kal', singer: 'Arijit Singh' },
        'tujhe kitna chahne lage': { movie: 'Kabir Singh', singer: 'Arijit Singh' },
        'sanam re': { movie: 'Sanam Re', singer: 'Arijit Singh' },
        'gerua': { movie: 'Dilwale', singer: 'Arijit Singh' },
        'sun saathiya': { movie: 'ABCD 2', singer: 'Priya Saraiya' },
        'galliyan': { movie: 'Ek Villain', singer: 'Ankit Tiwari' },
        'ishq wala love': { movie: 'Student Of The Year', singer: 'Salim Merchant' },
    };

    // --- Normalize text: remove filler words and clean input ---
    const normalizeText = (input) => {
        let text = input.toLowerCase().trim();
        
        // Remove punctuation
        text = text.replace(/[.,!?'"():;]/g, '');
        
        // Remove filler words (sort by length desc to handle phrases first)
        const sortedFillers = [...FILLER_WORDS].sort((a, b) => b.length - a.length);
        sortedFillers.forEach(filler => {
            const regex = new RegExp(`\\b${filler}\\b`, 'gi');
            text = text.replace(regex, '');
        });
        
        // Clean extra spaces
        text = text.replace(/\s+/g, ' ').trim();
        
        console.log('📝 Normalized text:', input, '→', text);
        return text;
    };

    // --- Apply phonetic corrections ---
    const applyPhoneticCorrections = (input) => {
        let text = input.toLowerCase();
        
        // Split into words and correct each
        const words = text.split(' ');
        const corrected = words.map(word => {
            // Check if this word has a phonetic correction
            for (const [wrong, right] of Object.entries(PHONETIC_MAP)) {
                if (word === wrong || word.includes(wrong)) {
                    return word.replace(wrong, right);
                }
            }
            return word;
        });
        
        const result = corrected.join(' ');
        if (result !== text) {
            console.log('🔊 Phonetic correction:', input, '→', result);
        }
        return result;
    };

    // --- Function to correct song spelling ---
    const correctSongSpelling = (input) => {
        const lower = input.toLowerCase().trim();
        
        // Check exact match first
        if (SONG_CORRECTIONS[lower]) {
            console.log('🔧 Spelling corrected (exact):', input, '→', SONG_CORRECTIONS[lower]);
            return SONG_CORRECTIONS[lower];
        }
        
        // Check partial matches (if input contains the misspelled word)
        for (const [wrong, correct] of Object.entries(SONG_CORRECTIONS)) {
            if (lower.includes(wrong)) {
                console.log('🔧 Spelling corrected (partial):', input, '→', correct);
                return correct;
            }
        }
        
        // Fuzzy match - check if similar (allow 1-2 char difference)
        for (const [wrong, correct] of Object.entries(SONG_CORRECTIONS)) {
            if (isSimilar(lower, wrong)) {
                console.log('🔧 Spelling corrected (fuzzy):', input, '→', correct);
                return correct;
            }
        }
        
        return input;
    };

    // --- Levenshtein distance for fuzzy matching ---
    const levenshtein = (a, b) => {
        const matrix = [];
        for (let i = 0; i <= b.length; i++) matrix[i] = [i];
        for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                matrix[i][j] = b[i-1] === a[j-1] 
                    ? matrix[i-1][j-1]
                    : Math.min(matrix[i-1][j-1] + 1, matrix[i][j-1] + 1, matrix[i-1][j] + 1);
            }
        }
        return matrix[b.length][a.length];
    };

    // --- Simple similarity check (allows minor differences) ---
    const isSimilar = (str1, str2) => {
        if (Math.abs(str1.length - str2.length) > 3) return false;
        
        // Use levenshtein for more accurate fuzzy matching
        const distance = levenshtein(str1, str2);
        const maxLen = Math.max(str1.length, str2.length);
        const similarity = 1 - (distance / maxLen);
        
        return similarity >= 0.75; // 75% similar or more
    };

    // --- Get query expansion variations ---
    const getQueryVariations = (songName) => {
        const lowerSong = songName.toLowerCase();
        const variations = [
            `${songName} official song`,
            `${songName} full song`,
            `${songName} official audio`,
        ];
        
        // Add movie/singer context if available
        const context = SONG_CONTEXT[lowerSong];
        if (context) {
            if (context.movie) {
                variations.push(`${songName} ${context.movie} song`);
            }
            if (context.singer) {
                variations.push(`${songName} ${context.singer} song`);
            }
        }
        
        variations.push(`${songName} lyrics`);
        return variations;
    };

    // --- YouTube search with ranking ---
    const searchYouTube = async (query) => {
        const cacheKey = query.toLowerCase().trim();
        const cached = ytSearchCacheRef.current.get(cacheKey);
        if (cached && Date.now() - cached.at < 120000) {
            return cached.data;
        }

        const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&videoCategoryId=10&maxResults=15&key=${CONFIG.YOUTUBE_API_KEY}`;

        const response = await fetchWithRetry(searchUrl, {}, 1, 9000);
        if (!response.ok) return [];

        const data = await response.json();
        const videos = data.items || [];

        ytSearchCacheRef.current.set(cacheKey, { at: Date.now(), data: videos });
        console.log(`🔍 Search "${query}": ${videos.length} results`);
        return videos;
    };

    // --- Rank videos by quality (official, views, match) ---
    const rankVideos = (videos, searchTerm) => {
        const blackList = ["cover", "karaoke", "instrumental", "reaction", "tutorial", "lesson", "live performance", "concert", "remix", "slowed", "reverb", "8d audio", "lofi"];
        const searchWords = searchTerm.toLowerCase().split(' ').filter(w => w.length >= 2);

        const ranked = videos.map(video => {
            const title = video.snippet.title.toLowerCase();
            const channel = video.snippet.channelTitle.toLowerCase();
            const description = (video.snippet.description || '').toLowerCase();

            // Skip blacklisted
            if (blackList.some(word => title.includes(word))) return { video, score: -100 };

            let score = 0;

            // Match search words in title (highest priority)
            searchWords.forEach(word => {
                if (title.includes(word)) score += 15;
                if (channel.includes(word)) score += 8;
            });

            // PRIORITY 1: Official Video (highest score)
            if (title.includes('official video') || title.includes('official music video')) {
                score += 50;
            }
            
            // PRIORITY 2: Official Audio
            if (title.includes('official audio') || title.includes('official song')) {
                score += 40;
            }
            
            // PRIORITY 3: Verified/Official channels
            const officialChannels = ['t-series', 'zee music', 'sony music', 'yrf', 'tips official', 'saregama', 'venus', 'eros now', 'speed records', 'desi melodies', 'universal music'];
            if (officialChannels.some(ch => channel.includes(ch))) {
                score += 35;
            }
            
            if (channel.includes('official') || channel.includes('vevo')) {
                score += 30;
            }

            // PRIORITY 4: Full song indication
            if (title.includes('full song') || title.includes('full video') || title.includes('full audio')) {
                score += 20;
            }

            // Bonus for HD/4K
            if (title.includes('hd') || title.includes('4k')) {
                score += 5;
            }

            // Penalty for shorts
            if (title.includes('shorts') || title.includes('#shorts')) {
                score -= 30;
            }

            return { video, score };
        });

        // Sort by score descending
        ranked.sort((a, b) => b.score - a.score);
        
        console.log('📊 Top ranked results:', ranked.slice(0, 3).map(r => `${r.video.snippet.title.substring(0, 40)}... (score: ${r.score})`));
        
        return ranked.filter(r => r.score >= 0).map(r => r.video);
    };

    // ============================================================
    // 🎵 MAIN MUSIC REQUEST HANDLER
    // ============================================================
    const handleMusicRequest = async (songName) => {
        console.log('🎵 handleMusicRequest called:', songName);

        // STEP 1: Normalize text (remove filler words)
        let processedName = normalizeText(songName);
        console.log('📝 Step 1 - Normalized:', processedName);

        // STEP 2: Apply phonetic corrections
        processedName = applyPhoneticCorrections(processedName);
        console.log('🔊 Step 2 - Phonetic:', processedName);

        // STEP 3: Correct spelling using dictionary
        const correctedName = correctSongSpelling(processedName);
        console.log('🔧 Step 3 - Spelling corrected:', correctedName);

        // Show "Finding..." immediately with corrected name
        updateState({ response: `🔍 "${correctedName}" dhundh raha hun...`, currentSong: null, isThinking: true });

        // On mobile, stop mic during music search
        if (isMobileRef.current) {
            stopMic();
            console.log('📱 Mobile: Stopped mic for music search');
        }

        try {
            // Artist name corrections
            let cleanTerm = correctedName
                .replace(/argit|argit singh|arigit/gi, 'arijit singh')
                .replace(/atif asalam|aatif aslam/gi, 'atif aslam')
                .replace(/shreya ghosal|shreya goshal/gi, 'shreya ghoshal')
                .trim();

            if (!cleanTerm || cleanTerm.length < 2) {
                cleanTerm = correctedName.trim();
            }
            console.log('🔍 Final search term:', cleanTerm);

            // STEP 4: Search with intelligent query expansion
            let videos = [];
            
            // Try main search first
            videos = await searchYouTube(cleanTerm + ' song');
            
            // If no results or low quality, try variations
            if (videos.length < 3) {
                console.log('🔄 Trying query variations...');
                const variations = getQueryVariations(cleanTerm);
                
                for (const variation of variations) {
                    if (videos.length >= 5) break;
                    const moreVideos = await searchYouTube(variation);
                    videos = [...videos, ...moreVideos];
                }
            }
            
            // If still nothing, try without "song" suffix
            if (videos.length === 0) {
                console.log('🔄 Trying broad search...');
                videos = await searchYouTube(cleanTerm);
            }

            // STEP 5 & 6: Rank videos and select best
            if (videos.length === 0) {
                console.log('❌ No videos found for:', cleanTerm);
                updateState({ isThinking: false });
                // STEP 7: Ask for clarification if song not found
                return `"${songName}" nahi mila. Kya tum movie ya singer ka naam bata sakte ho? Jaise: "${correctedName} by Arijit Singh" ya "${correctedName} movie song"`;
            }

            // Remove duplicates and rank
            const uniqueVideos = [...new Map(videos.map(v => [v.id.videoId, v])).values()];
            const rankedVideos = rankVideos(uniqueVideos, cleanTerm);
            
            if (rankedVideos.length === 0) {
                console.log('❌ All results were filtered out');
                updateState({ isThinking: false });
                return `"${correctedName}" ka official version nahi mila. Movie ya singer batao!`;
            }

            const bestMatch = rankedVideos[0];
            console.log('🏆 Best match:', bestMatch.snippet.title);

            const videoId = bestMatch.id.videoId;
            const embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;

            // Parse title to get song name (remove extra text)
            let songTitle = bestMatch.snippet.title
                .replace(/\(Official.*?\)/gi, '')
                .replace(/\[Official.*?\]/gi, '')
                .replace(/\|.*$/g, '')
                .replace(/Full Video.*$/gi, '')
                .replace(/Full Song.*$/gi, '')
                .replace(/Audio.*$/gi, '')
                .replace(/HD.*$/gi, '')
                .replace(/4K.*$/gi, '')
                .trim();

            const songData = {
                title: songTitle || bestMatch.snippet.title,
                artist: bestMatch.snippet.channelTitle.replace(' - Topic', ''),
                cover: bestMatch.snippet.thumbnails.high?.url || bestMatch.snippet.thumbnails.default?.url,
                url: embedUrl,
                videoId: videoId,
                type: "youtube"
            };

            console.log('✅ YouTube song found:', songData.title);
            console.log('🔗 Video ID:', videoId);

            // STOP MIC when song starts
            clearTimeout(micRetryRef.current);
            stopMic();
            awakeRef.current = false;
            console.log('🎵 Song starting, mic stopped');

            const responseText = `🎵 Ye lo "${songData.title}" by ${songData.artist}!`;

            // Set currentSong AND response together to trigger player render
            updateState({ 
                currentSong: songData, 
                response: responseText,
                isAwake: false, 
                isThinking: false 
            });
            console.log('📱 State updated with YouTube song - currentSong SET');
            console.log('📱 Song data:', JSON.stringify(songData));

            // Save to song history
            persistRef.current.songHistory = [
                {
                    title: songData.title,
                    artist: songData.artist,
                    cover: songData.cover,
                    url: songData.url,
                    videoId: songData.videoId,
                    type: songData.type,
                    playedAt: Date.now()
                },
                ...(persistRef.current.songHistory || [])
            ].slice(0, 50);
            persistMemory();

            return responseText;  // Return same text to avoid duplicate response
        } catch (err) {
            console.error('❌ Music search error:', err);
            updateState({ isThinking: false });
            return `Connection error! Network check karo.`;
        }
    };

    const getPreviousSongFromHistory = () => {
        const history = persistRef.current.songHistory || [];
        if (history.length === 0) return null;

        // Prefer the most recent song that is different from currently playing one
        const currentVideoId = state.currentSong?.videoId;
        const previous = history.find((s) => (s.videoId || `${s.title}|${s.artist}`) !== (currentVideoId || `${state.currentSong?.title}|${state.currentSong?.artist}`));
        return previous || history[0];
    };

    const replaySongFromHistory = async (entry) => {
        if (!entry) return null;

        // If we have exact playback metadata, replay exact same song/video
        if (entry.videoId) {
            const songData = {
                title: entry.title,
                artist: entry.artist,
                cover: entry.cover || '',
                url: entry.url || `https://www.youtube.com/embed/${entry.videoId}?autoplay=1&rel=0`,
                videoId: entry.videoId,
                type: entry.type || 'youtube'
            };

            clearTimeout(micRetryRef.current);
            stopMic();
            awakeRef.current = false;

            const responseText = `🎵 Theek hai, wahi gaana chala diya: "${songData.title}".`;
            updateState({
                currentSong: songData,
                response: responseText,
                isAwake: false,
                isThinking: false
            });

            // Move replayed song to top of history
            persistRef.current.songHistory = [
                { ...songData, playedAt: Date.now() },
                ...(persistRef.current.songHistory || []).filter((s) => s.videoId !== songData.videoId)
            ].slice(0, 50);
            persistMemory();

            return responseText;
        }

        // Legacy history fallback (old entries had only title/artist)
        return await handleMusicRequest(`${entry.title} ${entry.artist || ''}`.trim());
    };

    const searchInternet = async (query) => {
        try {
            const response = await fetchWithRetry("https://api.tavily.com/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ api_key: CONFIG.TAVILY_API_KEY, query: query, search_depth: "basic", max_results: 3 })
            }, 1, 10000);
            const data = await response.json();
            return data.results ? data.results.slice(0, 3).map(r => r.content).join(" | ") : "No live data.";
        } catch (err) {
            return "Search failed.";
        }
    };

    // --- WEATHER API (Open-Meteo - free, no API key needed) ---
    const getWeather = async (city = 'Delhi') => {
        try {
            // City coordinates mapping
            const cityCoords = {
                'delhi': { lat: 28.6139, lon: 77.2090 },
                'mumbai': { lat: 19.0760, lon: 72.8777 },
                'bangalore': { lat: 12.9716, lon: 77.5946 },
                'bengaluru': { lat: 12.9716, lon: 77.5946 },
                'chennai': { lat: 13.0827, lon: 80.2707 },
                'kolkata': { lat: 22.5726, lon: 88.3639 },
                'hyderabad': { lat: 17.3850, lon: 78.4867 },
                'pune': { lat: 18.5204, lon: 73.8567 },
                'jaipur': { lat: 26.9124, lon: 75.7873 },
                'ahmedabad': { lat: 23.0225, lon: 72.5714 },
                'lucknow': { lat: 26.8467, lon: 80.9462 },
                'surat': { lat: 21.1702, lon: 72.8311 },
                'kanpur': { lat: 26.4499, lon: 80.3319 },
                'nagpur': { lat: 21.1458, lon: 79.0882 },
                'indore': { lat: 22.7196, lon: 75.8577 },
                'bhopal': { lat: 23.2599, lon: 77.4126 },
                'patna': { lat: 25.5941, lon: 85.1376 },
                'vadodara': { lat: 22.3072, lon: 73.1812 },
                'goa': { lat: 15.2993, lon: 74.1240 },
                'chandigarh': { lat: 30.7333, lon: 76.7794 },
                'coimbatore': { lat: 11.0168, lon: 76.9558 },
                'kochi': { lat: 9.9312, lon: 76.2673 },
                'visakhapatnam': { lat: 17.6868, lon: 83.2185 },
                'agra': { lat: 27.1767, lon: 78.0081 },
                'varanasi': { lat: 25.3176, lon: 82.9739 },
            };

            const cityLower = city.toLowerCase();
            const coords = cityCoords[cityLower] || { lat: 28.6139, lon: 77.2090 }; // Default to Delhi

            // Open-Meteo API - free, no key needed
            const response = await fetchWithRetry(
                `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia/Kolkata`
            , {}, 1, 8000);
            const data = await response.json();

            if (data.current) {
                const temp = Math.round(data.current.temperature_2m);
                const humidity = data.current.relative_humidity_2m;
                const windSpeed = Math.round(data.current.wind_speed_10m);
                const weatherCode = data.current.weather_code;

                // Weather code to description
                const weatherDesc = {
                    0: 'clear sky',
                    1: 'mostly clear', 2: 'partly cloudy', 3: 'cloudy',
                    45: 'foggy', 48: 'foggy',
                    51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle',
                    61: 'light rain', 63: 'rain', 65: 'heavy rain',
                    71: 'light snow', 73: 'snow', 75: 'heavy snow',
                    80: 'rain showers', 81: 'rain showers', 82: 'heavy rain',
                    95: 'thunderstorm', 96: 'thunderstorm', 99: 'severe thunderstorm'
                };
                const condition = weatherDesc[weatherCode] || 'normal';

                return {
                    city: city,
                    temp: temp,
                    humidity: humidity,
                    text: `${city} mein abhi ${temp} degree hai, ${condition}. Humidity ${humidity} percent aur hawa ${windSpeed} kilometer per hour chal rahi hai.`
                };
            }
            return { text: `${city} ka weather abhi available nahi hai.` };
        } catch (err) {
            console.error('Weather error:', err);
            return { text: "Weather data nahi mil raha. Internet check karo!" };
        }
    };

    // --- NEWS (via Tavily - actual content) ---
    const getNews = async (topic = 'India') => {
        try {
            const response = await fetchWithRetry("https://api.tavily.com/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    api_key: CONFIG.TAVILY_API_KEY,
                    query: `${topic} news today latest breaking`,
                    search_depth: "advanced",
                    max_results: 5,
                    include_answer: true
                })
            }, 1, 10000);
            const data = await response.json();

            // If Tavily provides a direct answer, use that
            if (data.answer) {
                const cleanAnswer = data.answer
                    .replace(/\[.*?\]/g, '') // Remove citations
                    .replace(/https?:\/\/\S+/g, '') // Remove URLs
                    .slice(0, 400);
                return { text: cleanAnswer };
            }

            // Otherwise extract content from results
            if (data.results && data.results.length > 0) {
                const newsItems = data.results
                    .filter(r => r.content && r.content.length > 50)
                    .slice(0, 3)
                    .map((r, i) => {
                        // Clean content - first 100 chars
                        let content = r.content
                            .replace(/\[.*?\]/g, '')
                            .replace(/https?:\/\/\S+/g, '')
                            .replace(/\s+/g, ' ')
                            .trim()
                            .slice(0, 120);
                        return `${i + 1}. ${content}`;
                    })
                    .join(' ');

                if (newsItems.length > 0) {
                    return { text: `${topic} ki latest news: ${newsItems}` };
                }
            }
            return { text: "Abhi koi nayi news nahi mili." };
        } catch (err) {
            console.error('News error:', err);
            return { text: "News fetch nahi ho payi. Try again!" };
        }
    };

    // --- ADD NOTE ---
    const addNote = useCallback((noteText) => {
        const notes = loadNotes();
        const newNote = {
            id: Date.now(),
            text: noteText,
            createdAt: new Date().toISOString()
        };
        notes.unshift(newNote);
        saveNotes(notes.slice(0, 100)); // Keep max 100 notes
        return newNote;
    }, []);

    // --- GET NOTES ---
    const getNotes = useCallback(() => {
        return loadNotes();
    }, []);

    // --- DELETE NOTE ---
    const deleteNote = useCallback((noteId) => {
        const notes = loadNotes();
        const updated = notes.filter(n => n.id !== noteId);
        saveNotes(updated);
    }, []);

    // --- SET TIMER ---
    const timerCallbacksRef = useRef([]);
    const setTimer = useCallback((ms, label = 'Timer') => {
        const timerId = setTimeout(() => {
            if (activeRef.current && speakFnRef.current) {
                const msg = `Timer done! ${label}`;
                updateState({ response: msg, proactiveMsg: msg });
                speakFnRef.current(msg);
                // Play a beep sound
                try {
                    const beep = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
                    beep.volume = 0.5;
                    beep.play().catch(() => { });
                } catch { }
            }
        }, ms);
        timerCallbacksRef.current.push(timerId);
        return timerId;
    }, []);

    // --- DAILY BRIEFING ---
    const getDailyBriefing = async () => {
        try {
            const [weather, news] = await Promise.all([
                getWeather('Delhi'),
                getNews('India')
            ]);

            const reminders = loadReminders();
            const notes = loadNotes().slice(0, 3);

            let briefing = `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'} Praveen! `;
            briefing += `Weather: ${weather.text}. `;

            if (news.headlines) {
                briefing += `News: ${news.headlines.split('.')[0]}. `;
            }

            if (reminders.length > 0) {
                briefing += `You have ${reminders.length} reminder${reminders.length > 1 ? 's' : ''} pending. `;
            }

            if (notes.length > 0) {
                briefing += `Recent note: ${notes[0].text}. `;
            }

            return briefing;
        } catch (err) {
            return "Good day Praveen! Ready to help you.";
        }
    };

    // --- JOKES (Hindi/English mix) ---
    const JOKES = [
        "Teacher: Tum class mein kyun so rahe ho? Student: Aapki awaaz itni meethi hai, neend aa gayi!",
        "Doctor: Aap bahut mote ho. Patient: Main second opinion chahta hun. Doctor: Acha, aap ugly bhi ho!",
        "Why don't scientists trust atoms? Because they make up everything!",
        "Pappu: Papa mujhe hero banna hai. Papa: Pehle zero to ban ja!",
        "What do you call a fake noodle? An impasta!",
        "Wife: Mujhe lagta hai tum mujhse pyar nahi karte. Husband: Main toh sirf tumse hi baat karta hun, baaki se jhagda!",
        "Why did the scarecrow win an award? Because he was outstanding in his field!",
        "Santa: Main apni biwi ke saath behas nahi karta. Banta: Kyun? Santa: Jeetna mushkil hai, haarna dangerous!"
    ];

    const getRandomJoke = () => {
        return JOKES[Math.floor(Math.random() * JOKES.length)];
    };

    // --- MOTIVATIONAL QUOTES ---
    const QUOTES = [
        "Himmat mat haaro, mushkilein raaste hain manzil nahi.",
        "Sapne wo nahi jo neend mein aaye, sapne wo hain jo neend nahi aane de.",
        "Believe you can and you're halfway there.",
        "Mehnat itni khamoshi se karo ki success shor machaye.",
        "The only way to do great work is to love what you do.",
        "Haar ke baad hi jeet ka maza aata hai.",
        "Success is not final, failure is not fatal. Keep going!",
        "Zindagi mein kuch bada karna hai toh chote logon ki baatein sunna band karo."
    ];

    const getRandomQuote = () => {
        return QUOTES[Math.floor(Math.random() * QUOTES.length)];
    };

    const detectSongVibe = (title = '', artist = '') => {
        const text = `${title} ${artist}`.toLowerCase();

        const vibeKeywords = {
            romantic: ['love', 'dil', 'ishq', 'mohabbat', 'romantic', 'sanam', 'pyaar', 'jaan'],
            sad: ['sad', 'judai', 'alone', 'breakup', 'dard', 'rona', 'tanha', 'hurt'],
            calm: ['lofi', 'acoustic', 'sufi', 'peaceful', 'relax', 'soft', 'chill'],
            party: ['party', 'dance', 'club', 'dj', 'beat', 'energetic', 'celebration'],
            devotional: ['bhajan', 'devotional', 'aarti', 'allah', 'krishna', 'ram', 'waheguru']
        };

        let best = 'neutral';
        let bestScore = 0;
        Object.entries(vibeKeywords).forEach(([vibe, words]) => {
            const score = words.filter((w) => text.includes(w)).length;
            if (score > bestScore) {
                bestScore = score;
                best = vibe;
            }
        });

        return best;
    };

    const getMoodBasedFollowupSongQuery = (title, artist, moodValue) => {
        const base = `${title || ''} ${artist || ''}`.trim() || 'romantic hindi songs';
        const vibe = detectSongVibe(title, artist);
        const moodKey = (moodValue || 'neutral').toLowerCase();

        const vibeHints = {
            romantic: 'romantic similar song same vibe',
            sad: 'emotional soft similar song',
            calm: 'calm soothing similar song',
            party: 'party dance similar song',
            devotional: 'devotional similar song',
            neutral: ''
        };

        const moodHints = {
            sad: 'soft acoustic',
            happy: 'feel good',
            excited: 'energetic',
            angry: 'calm relaxing',
            calm: 'peaceful',
            neutral: 'popular'
        };

        // Prioritize song vibe first; mood is only a light fallback.
        const hint = (vibeHints[vibe] || '').trim() || `${moodHints[moodKey] || moodHints.neutral} related song`;
        return `${base} ${hint}`.trim();
    };

    const getApsisIntroResponse = useCallback((isMobileDevice) => {
        const baseSections = [
            '🤖 APSIS - Your Smart AI Companion',
            '',
            'Namaste Praveen!',
            'Main APSIS hoon - tumhara smart AI assistant aur digital best friend.',
            '',
            'Main sirf ek basic chatbot nahi hoon.',
            'Main ek intelligent AI system hoon jo tumhari help karne ke liye multiple advanced capabilities use karta hoon.',
            '',
            'Yeh meri main abilities hain:',
            '',
            '🎵 1. Advanced Music System',
            '• Main internet se full songs dhund kar play kar sakta hoon (sirf preview nahi).',
            '• Agar tum song ka naam galat bol do, main automatically spelling correct karke sahi official track dhund leta hoon.',
            '• Main smart search aur intelligent ranking use karta hoon taaki hamesha best version hi play ho.',
            '',
            '🗣️ 2. Natural Voice Interaction',
            '• Meri voice natural aur human-like hai, robotic nahi lagti.',
            '• Main Hinglish me bilkul natural tareeke se baat karta hoon.',
            '• Main Hindi, English aur kai Indian languages samajh sakta hoon.',
            '',
            '🧠 3. Contextual Memory',
            '• Mujhe yaad rehta hai ki humne aaj ya kal kya baat ki thi.',
            '• Mujhe user ka naam (Praveen) aur uski preferences yaad rehti hain.',
            '• Isse conversation personalized aur natural feel hoti hai.',
            '',
            '🛠️ 4. Smart Assistant Tools',
            'Main daily life ke kaafi kaam automate kar sakta hoon:',
            '☀ Weather Updates - Live mausam ki jaankari dena',
            '📰 Latest News - Desh aur duniya ki fresh news batana',
            '🔢 Calculations - Math problems instantly solve karna',
            '⏰ Timers & Reminders - Timer lagana ya reminders set karna',
            '📝 Notes - Important baatein save karna aur baad me recall karna',
            '',
            '🔍 5. Intelligent AI Thinking',
            'Main tumhare message ko analyze karta hoon, tumhara intent samajhta hoon, aur phir decide karta hoon ki kaunsa tool ya knowledge use karke best response dena hai.',
            '',
        ];

        const listeningSection = isMobileDevice
            ? []
            : [
                '🎙️ 6. Continuous Listening Mode (Supported Devices Only)',
                'If the device supports it, I can stay in listening mode and activate when the wake phrase "Hello APSIS" is spoken.',
                '',
            ];

        const tailSections = [
            '🤝 7. Friendly Personality',
            'Main sirf ek AI tool nahi hoon - main tumhari digital companion hoon.',
            'Main hamesha friendly, helpful aur engaging tareeke se baat karta hoon.',
            '',
            'Toh batao Praveen 😊',
            'Aaj kya karein?',
            '',
            'Koi gaana sunna hai 🎶',
            'Ya latest news check karein 🌤️',
            'Ya phir koi interesting sawal poochna hai?'
        ];

        return [...baseSections, ...listeningSection, ...tailSections].join('\n');
    }, []);

    // --- ROBOT MODE: Bulletproof Mic - BUT stays OFF on mobile until user taps ---
    const startMic = useCallback(() => {
        clearTimeout(micRetryRef.current);

        if (!activeRef.current) return;
        if (micBlockedRef.current) return;

        // MOBILE: Don't start mic unless user has tapped button (awakeRef = true)
        if (isMobileRef.current && !awakeRef.current) {
            console.log('📱 Mobile: Mic off until user taps button.');
            return;
        }

        // If song is playing AND user is NOT awake, DON'T start mic
        if (state.currentSong && !awakeRef.current) {
            console.log('🎵 Song playing, mic paused. Tap button to wake.');
            return;
        }

        const minInterval = 500;
        const now = Date.now();
        if (now - lastRestartRef.current < minInterval) {
            micRetryRef.current = setTimeout(() => startMic(), minInterval);
            return;
        }

        lastRestartRef.current = now;
        try {
            if (recognitionRef.current) {
                recognitionRef.current.lang = state.listenLang;
                recognitionRef.current.start();
                console.log('🎤 Mic started');
            }
        } catch (e) {
            const message = String(e?.message || '').toLowerCase();
            if (message.includes('not-allowed') || message.includes('permission')) {
                micBlockedRef.current = true;
                handleMicUnavailable(
                    'Mic permission allow nahi hai. Address bar me microphone Allow karo aur phir try karo.',
                    'mic-permission-denied'
                );
                return;
            }
            micRetryRef.current = setTimeout(() => startMic(), 1000);
        }
    }, [state.listenLang, state.currentSong, handleMicUnavailable]);

    const stopMic = useCallback(() => {
        try { recognitionRef.current.stop(); } catch (e) { }
    }, []);

    // --- NATURAL VOICE SELECTION: Picks best human-like voice available ---
    const selectBestVoice = useCallback((langCode, voices) => {
        // Priority keywords for natural/neural voices (sound most human)
        const naturalKeywords = ['natural', 'neural', 'wavenet', 'premium', 'enhanced'];
        const goodVoices = ['google', 'microsoft', 'samantha', 'karen', 'daniel', 'moira', 'tessa', 'fiona'];

        // Filter voices for this language
        const langVoices = voices.filter(v => v.lang.includes(langCode) || v.lang.startsWith(langCode.split('-')[0]));

        // Try to find a natural/neural voice first (most human-like)
        for (const keyword of naturalKeywords) {
            const natural = langVoices.find(v => v.name.toLowerCase().includes(keyword));
            if (natural) return natural;
        }

        // Try to find a good quality voice brand
        for (const brand of goodVoices) {
            const branded = langVoices.find(v => v.name.toLowerCase().includes(brand));
            if (branded) return branded;
        }

        // Prefer female voices (often sound more natural in TTS)
        const femaleVoice = langVoices.find(v =>
            v.name.toLowerCase().includes('female') ||
            v.name.toLowerCase().includes('zira') ||
            v.name.toLowerCase().includes('hazel') ||
            v.name.toLowerCase().includes('susan')
        );
        if (femaleVoice) return femaleVoice;

        // Return first available for the language, or any English voice
        return langVoices[0] || voices.find(v => v.lang.startsWith('en'));
    }, []);

    // --- ELEVENLABS NATURAL VOICE TTS (TURBO - FAST) ---
    const speakWithElevenLabs = useCallback(async (text, moodOverride) => {
        const currentMood = moodOverride || state.mood || 'neutral';
        const moodParams = MOOD_VOICE[currentMood] || MOOD_VOICE.neutral;

        // Simplified settings for faster processing
        let stability = 0.5;
        let similarityBoost = 0.8;

        // TRUNCATE long text to avoid API timeout (max 500 chars for speed)
        let speakText = text;
        if (speakText.length > 500) {
            // Find a good break point
            let cutoff = speakText.substring(0, 500);
            const lastPeriod = cutoff.lastIndexOf('.');
            const lastComma = cutoff.lastIndexOf(',');
            const breakPoint = Math.max(lastPeriod, lastComma);
            if (breakPoint > 300) {
                speakText = cutoff.substring(0, breakPoint + 1);
            } else {
                speakText = cutoff + '...';
            }
            console.log('📏 Text truncated from', text.length, 'to', speakText.length, 'chars');
        }

        console.log('🎤 ElevenLabs: Calling API...');
        console.log('🔑 Voice ID:', CONFIG.ELEVENLABS_VOICE_ID);
        console.log('📝 Text length:', speakText.length);

        try {
            // Add timeout to prevent hanging
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout

            const response = await fetch(
                `https://api.elevenlabs.io/v1/text-to-speech/${CONFIG.ELEVENLABS_VOICE_ID}?optimize_streaming_latency=4&output_format=mp3_22050_32`,
                {
                    method: 'POST',
                    headers: {
                        'Accept': 'audio/mpeg',
                        'Content-Type': 'application/json',
                        'xi-api-key': CONFIG.ELEVENLABS_API_KEY
                    },
                    body: JSON.stringify({
                        text: speakText,
                        model_id: CONFIG.ELEVENLABS_MODEL,
                        voice_settings: {
                            stability: stability,
                            similarity_boost: similarityBoost
                        }
                    }),
                    signal: controller.signal
                }
            );

            clearTimeout(timeoutId);

            console.log('📡 API Response status:', response.status);

            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ ElevenLabs API error:', response.status, errorText);
                throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
            }

            const audioBlob = await response.blob();
            console.log('🔊 Audio blob size:', audioBlob.size, 'bytes, type:', audioBlob.type);

            if (audioBlob.size < 100) {
                console.error('❌ Audio blob too small, likely empty');
                throw new Error('Empty audio response');
            }

            const audioUrl = URL.createObjectURL(audioBlob);
            console.log('🎵 Audio URL created:', audioUrl);

            const audio = new Audio();
            audio.preload = 'auto';
            audio.src = audioUrl;

            audio.playbackRate = moodParams.rate;
            audio.volume = 1.0;

            audio.onended = () => {
                console.log('✅ Audio playback ended');
                URL.revokeObjectURL(audioUrl);
                lastSpeakEndRef.current = Date.now();

                // RESTORE MUSIC VOLUME to 100% after AI finishes
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: 100 } }));
                console.log('🔊 Music volume restored');

                setTimeout(() => {
                    isSpeakingRef.current = false;
                    if (activeRef.current) {
                        // MOBILE: Turn OFF mic after speaking - user must tap again
                        if (isMobileRef.current) {
                            awakeRef.current = false;
                            updateState({ isSpeaking: false, isAwake: false, mode: 'standby', transcript: '' });
                            console.log('📱 Mobile: Mic OFF after response. Tap to speak again.');
                        } else {
                            // DESKTOP: Auto-restart mic
                            awakeRef.current = true;
                            updateState({ isSpeaking: false, isAwake: true, mode: 'listening', transcript: '' });
                            clearTimeout(silenceTimerRef.current);
                            startMic();
                        }
                    }
                }, 800);
            };

            console.log('▶️ Loading and playing audio...');

            // Wait for audio to be ready, then play
            await new Promise((resolve, reject) => {
                const handleError = (e) => {
                    console.error('❌ Audio error:', e);
                    URL.revokeObjectURL(audioUrl);
                    lastSpeakEndRef.current = Date.now();
                    // RESTORE MUSIC VOLUME on audio error
                    window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: 100 } }));
                    setTimeout(() => {
                        isSpeakingRef.current = false;
                        // MOBILE: Turn OFF mic after error too
                        if (isMobileRef.current) {
                            awakeRef.current = false;
                            updateState({ isSpeaking: false, isAwake: false, mode: 'standby', transcript: '' });
                        } else {
                            awakeRef.current = true;
                            updateState({ isSpeaking: false, isAwake: true, mode: 'listening', transcript: '' });
                            clearTimeout(silenceTimerRef.current);
                            startMic();
                        }
                    }, 500);
                    reject(e);
                };

                audio.onerror = handleError;
                audio.oncanplaythrough = () => {
                    console.log('✅ Audio loaded, ready to play');
                    resolve();
                };
                audio.load();
                // Timeout after 5 seconds
                setTimeout(resolve, 5000);
            });

            console.log('✅ Audio loaded, attempting play...');

            // Try to play - if autoplay is blocked, fall back to browser TTS
            try {
                const playPromise = audio.play();
                if (playPromise !== undefined) {
                    await playPromise;
                }
                console.log('🎤 ElevenLabs voice playing!');
            } catch (playError) {
                console.error('⚠️ ElevenLabs autoplay blocked:', playError.message);
                URL.revokeObjectURL(audioUrl);
                return false;
            }

            return true;
        } catch (error) {
            console.error('❌ ElevenLabs error:', error.message);
            return false;
        }
    }, [state.mood, startMic]);

    // --- BROWSER TTS (Primary - Reliable) ---
    const speakWithBrowser = useCallback((text, moodOverride) => {
        // Ensure voices are loaded
        let voices = synthRef.current.getVoices();
        if (voices.length === 0) {
            // Wait for voices to load
            synthRef.current.onvoiceschanged = () => {
                voices = synthRef.current.getVoices();
                doSpeak(voices);
            };
            // Also try after small delay
            setTimeout(() => {
                voices = synthRef.current.getVoices();
                if (voices.length > 0) doSpeak(voices);
            }, 100);
        } else {
            doSpeak(voices);
        }

        function doSpeak(voiceList) {
            const utterance = new SpeechSynthesisUtterance(text);

            let langCode = 'en-US';
            if (/[\u0900-\u097F]/.test(text)) langCode = 'hi-IN';
            else if (/[\u0C80-\u0CFF]/.test(text)) langCode = 'kn-IN';

            const bestVoice = selectBestVoice(langCode, voiceList);
            if (bestVoice) {
                utterance.voice = bestVoice;
                console.log('🎤 Voice:', bestVoice.name);
            }
            utterance.lang = langCode;

            const currentMood = moodOverride || state.mood || 'neutral';
            const moodParams = MOOD_VOICE[currentMood] || MOOD_VOICE.neutral;
            utterance.rate = state.voiceRate * moodParams.rate;
            utterance.pitch = moodParams.pitch;
            utterance.volume = 1.0;

            utterance.onend = () => {
                console.log('✅ Speech ended');
                lastSpeakEndRef.current = Date.now(); // Set cooldown timestamp
                // LONGER DELAY to avoid echo/self-hearing
                setTimeout(() => {
                    isSpeakingRef.current = false;
                    if (activeRef.current) {
                        awakeRef.current = true;
                        updateState({ isSpeaking: false, isAwake: true, mode: 'listening', transcript: '' });
                        clearTimeout(silenceTimerRef.current);
                        startMic();
                    }
                }, 800); // 800ms delay
            };
            utterance.onerror = (e) => {
                console.error('❌ Speech error:', e);
                lastSpeakEndRef.current = Date.now(); // Set cooldown timestamp
                setTimeout(() => {
                    isSpeakingRef.current = false;
                    awakeRef.current = true;
                    updateState({ isSpeaking: false, isAwake: true, mode: 'listening', transcript: '' });
                    clearTimeout(silenceTimerRef.current);
                    startMic();
                }, 500);
            };

            synthRef.current.speak(utterance);
            console.log('🔊 Speaking started...');
        }
    }, [selectBestVoice, startMic, state.voiceRate, state.mood]);

    // --- MAIN SPEAK FUNCTION: ElevenLabs primary + browser fallback ---
    const speak = useCallback(async (text, moodOverride) => {
        if (!activeRef.current) return;
        if (!text || text.trim().length === 0) return;

        // Netlify/production browsers block autoplay before first interaction.
        if (!audioUnlocked) {
            pendingSpeechRef.current = { text, mood: moodOverride };
            updateState({
                response: `${text}\n\n(Voice enable ke liye ek baar screen tap/click karo.)`,
                isSpeaking: false,
                mode: 'standby'
            });
            console.log('⏸️ Audio locked: queued speech until user interaction');
            return;
        }

        lastBotSpeechRef.current = {
            text: normalizeEchoText(text),
            at: Date.now()
        };

        isSpeakingRef.current = true;
        updateState({ isSpeaking: true, mode: 'speaking', transcript: '' });
        synthRef.current.cancel();
        stopMic(); // STOP MIC when AI speaks - avoid echo

        // DUCK MUSIC VOLUME - lower to 15% when AI speaks
        window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: 15 } }));
        console.log('🔉 Music volume lowered for AI speech');

        console.log('🔊 Speaking with ElevenLabs:', text.substring(0, 50) + '...');

        // ElevenLabs primary path
        try {
            const success = await speakWithElevenLabs(text, moodOverride);
            if (success) {
                console.log('✅ ElevenLabs success');
            } else {
                console.log('⚠️ ElevenLabs failed, using browser fallback');
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: 100 } }));
                speakWithBrowser(text, moodOverride);
            }
        } catch (err) {
            console.error('❌ ElevenLabs error:', err.message);
            window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: 100 } }));
            console.log('⚠️ Falling back to browser speech after ElevenLabs error');
            speakWithBrowser(text, moodOverride);
        }

    }, [stopMic, speakWithElevenLabs, speakWithBrowser, normalizeEchoText]);

    // Store speak function in ref for use in callbacks
    speakFnRef.current = speak;

    const getLocalFallbackReply = useCallback((input) => {
        const text = input.toLowerCase();
        if (text.match(/\b(hello|hi|hey|namaste|suno)\b/)) {
            return 'Haan Praveen, main yahin hoon. Bolo kya karna hai?';
        }
        if (text.match(/\b(weather|mausam|news|khabar|song|gaana|music|timer|note|reminder)\b/)) {
            return 'Network thoda unstable hai, par main ready hoon. Command dobara bolo, main turant try karta hoon.';
        }
        if (text.includes('help') || text.includes('features') || text.includes('tum kaun ho')) {
            return getApsisIntroResponse(isMobileRef.current);
        }
        return 'Thoda network issue aa gaya, lekin main rukunga nahi. Ek baar fir se bolo.';
    }, [getApsisIntroResponse]);

    // --- CONVERSATIONAL ROBOT MODE: casual talking companion ---
    const TASK_INTENT_REGEX = /\b(play|song|gaana|music|pause|resume|stop|band|weather|mausam|news|khabar|timer|alarm|reminder|note|save|calculate|plus|minus|multiply|divide|volume|briefing|joke|quote|search|required|play_song|get_weather|get_news|set_timer|add_note|get_notes)\b/i;

    const getCompanionReply = useCallback((text) => {
        if (!text || text.length < 2) return null;

        if (/\b(hi|hello|hey|namaste|hlo|yo|good morning|good evening|good night)\b/i.test(text)) {
            return [
                'Haan Praveen, main yahin hoon. Aaj kaisa feel kar rahe ho?',
                'Namaste Praveen! Baat karte hain, ya koi kaam karna hai?',
                'Hey Praveen, good to hear you. Batao aaj kya scene hai?'
            ][Math.floor(Math.random() * 3)];
        }

        if (/\b(kaise ho|how are you|kya haal|haal kaisa|aur sunao|kya chal raha)\b/i.test(text)) {
            return [
                'Main badhiya hoon, tum batao kaisa chal raha hai?',
                'Main full ready mode me hoon. Tumhara mood kaisa hai abhi?',
                'Sab sahi, main tumhare saath hoon. Aaj din kaisa gaya?'
            ][Math.floor(Math.random() * 3)];
        }

        if (/\b(lonely|akela|boring|bore|udaas|sad|down|tired|thak gaya|stress|tension)\b/i.test(text)) {
            return [
                'Main hoon na, aaram se baat karo. Jo dil me hai bol do.',
                'Theek hai, hum slow mode me baat karte hain. Main sun raha hoon.',
                'Koi baat nahi, step by step chalenge. Tum akela nahi ho.'
            ][Math.floor(Math.random() * 3)];
        }

        if (/\b(thank you|thanks|shukriya|dhanyavad|appreciate)\b/i.test(text)) {
            return [
                'Always, Praveen. Tum bolo aur main kar doon.',
                'Anytime! Mujhe accha lagta hai tumhari help karke.',
                'Welcome yaar, hum team hain.'
            ][Math.floor(Math.random() * 3)];
        }

        if (/\b(what can you do|tum kya kar sakte|help me|guide me|suggest)\b/i.test(text)) {
            return 'Main baat bhi kar sakta hoon aur kaam bhi: music, weather, news, notes, reminders, timers. Jo chahiye bolo.';
        }

        return null;
    }, []);

    const getAIResponse = async (userText) => {
        if (!activeRef.current) return;

        // --- MOOD DETECTION ---
        const detectedMood = detectMood(userText);
        updateState({ mood: detectedMood });

        const lowerText = userText.toLowerCase();

        // --- CONFIRMATION FLOW: if command was uncertain during song playback ---
        if (pendingCommandRef.current) {
            const yesPattern = /\b(haan|ha|han|yes|yep|yeah|ok|okay|karo|chalao|run|execute|sure|confirm|kar do|do it|haan karo)\b/i;
            const noPattern = /\b(nahi|na|no|cancel|mat|rehne do|stop|nahin|nope|don'?t)\b/i;

            if (yesPattern.test(lowerText)) {
                const commandToRun = pendingCommandRef.current.command;
                pendingCommandRef.current = null;
                userText = commandToRun;
            } else if (noPattern.test(lowerText)) {
                pendingCommandRef.current = null;
                const cancelMsg = 'Theek hai, command cancel kar diya.';
                updateState({ response: cancelMsg, isThinking: false });
                speak(cancelMsg, detectedMood);
                return;
            } else {
                const askAgain = 'Confirm karo: haan bolo run karne ke liye, ya na bolo cancel karne ke liye.';
                updateState({ response: askAgain, isThinking: false });
                speak(askAgain, detectedMood);
                return;
            }
        }

        // Prevent repeated execution for same transcript fragment in a short window
        const now = Date.now();
        const recent = lastProcessedRef.current;
        const effectiveLowerText = userText.toLowerCase();
        if (recent.text === effectiveLowerText && now - recent.at < 2200) {
            console.log('🛡️ Duplicate input ignored:', lowerText);
            return;
        }
        lastProcessedRef.current = { text: effectiveLowerText, at: now };

        // --- AUTO SWITCH: Task mode vs Conversational companion mode ---
        const isLikelyTaskIntent = TASK_INTENT_REGEX.test(effectiveLowerText);
        if (!isLikelyTaskIntent) {
            const companionReply = getCompanionReply(effectiveLowerText);
            if (companionReply) {
                updateState({ response: companionReply, isThinking: false, mode: 'listening' });
                speak(companionReply, detectedMood);
                return;
            }
        }

        // --- REMINDER DETECTION ---
        const reminderData = parseReminder(effectiveLowerText);
        if (reminderData) {
            addReminder(reminderData.ms, reminderData.reason);
            const confirmMsg = `Done! I'll remind you about ${reminderData.reason} in ${reminderData.amount} ${reminderData.unit}.`;
            updateState({ response: confirmMsg, isThinking: false });
            speak(confirmMsg, detectedMood);
            return;
        }

        // --- SMART VOLUME CONTROL ---
        const volMatch = effectiveLowerText.match(/volume\s*(\d+)\s*%?|volume\s*(up|down|kam|zyada|badha|kam kar)/);
        if (volMatch) {
            if (volMatch[1]) {
                const vol = Math.min(100, Math.max(0, parseInt(volMatch[1])));
                updateState({ volume: vol, response: `Volume set to ${vol}%.`, isThinking: false });
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: vol } }));
                speak(`Volume set to ${vol} percent.`, detectedMood);
            } else {
                const dir = volMatch[2];
                const delta = dir.match(/up|zyada|badha/) ? 20 : -20;
                setState(prev => {
                    const newVol = Math.min(100, Math.max(0, prev.volume + delta));
                    window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'volume', value: newVol } }));
                    return { ...prev, volume: newVol, response: `Volume ${delta > 0 ? 'increased' : 'decreased'} to ${newVol}%.`, isThinking: false };
                });
                speak(`Volume ${delta > 0 ? 'increased' : 'decreased'}.`, detectedMood);
            }
            return;
        }

        // --- SMART SPEED CONTROL ---
        const speedMatch = effectiveLowerText.match(/(?:speak|bolo|voice)\s*(slow|fast|dheere|tez|normal)|speed\s*(\d+)/);
        if (speedMatch) {
            let newRate = state.voiceRate;
            const cmd = speedMatch[1] || '';
            if (speedMatch[2]) {
                newRate = Math.min(2, Math.max(0.5, parseInt(speedMatch[2]) / 100));
            } else if (cmd.match(/slow|dheere/)) {
                newRate = Math.max(0.5, state.voiceRate - 0.2);
            } else if (cmd.match(/fast|tez/)) {
                newRate = Math.min(2.0, state.voiceRate + 0.2);
            } else if (cmd === 'normal') {
                newRate = 1.0;
            }
            updateState({ voiceRate: newRate, response: `Voice speed adjusted to ${Math.round(newRate * 100)}%.`, isThinking: false });
            speak(`Speed adjusted.`, detectedMood);
            return;
        }

        // --- PREVIOUS SONG REPLAY FROM HISTORY ---
        const previousSongIntent = /(previous song|last song|same song|that song|play previous|play last|pehle wala gana|pichla gana|jo pehle gana|wohi gana|wahi gana|pehla gaana|purana gaana|kal wala gaana|again that song)/i.test(effectiveLowerText);
        if (previousSongIntent) {
            const previousSong = getPreviousSongFromHistory();
            if (!previousSong) {
                const msg = 'Mere paas abhi koi song history nahi hai. Pehle koi gaana play karo.';
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
                return;
            }

            const replayMsg = await replaySongFromHistory(previousSong);
            if (replayMsg) {
                speak(replayMsg, detectedMood);
                return;
            }
        }

        // --- MULTILINGUAL MUSIC CONTROL (direct, no AI tag required) ---
        if (state.currentSong) {
            const hasPauseIntent = /(\bpause\b|\bruko\b|\bruk\b|\bhold\b|\bthehar\b|\bband karo\b|रुको|रोक|ठहरो|நிறுத்து|ஆட்டு|ఆపు|నిలిపి|બંધ|રોકો|ನಿಲ್ಲಿಸು|ತಡಿ|നിർത്തു|നിർത്തുക|ਰੋਕ|ਰੁਕ|ବନ୍ଦ)/i.test(effectiveLowerText);
            const hasResumeIntent = /(\bresume\b|\bcontinue\b|\bplay\b|\bchalu\b|\bchalao\b|\bstart\b|\bagain\b|चलाओ|चालू|जारी|फिर से|தொடர்|மீண்டும்|కొనసాగు|మళ్లీ|ચાલુ|ફરી|ಮುಂದುವರಿಸಿ|ಮತ್ತೆ|തുടരു|വീണ്ടും|ਜਾਰੀ|ਫਿਰ)/i.test(effectiveLowerText);
            const hasStopIntent = /(\bstop\b|\bclose\b|\bband\b|\bhatado\b|\bremove\b|बंद|रोक दो|हटा दो|நிறுத்து|மூடு|ఆపు|మూసి|બંધ|બંધ કરો|ನಿಲ್ಲಿಸು|ಮುಚ್ಚು|നിർത്തു|അടയ്‌ക്കൂ|ਰੋਕ ਦੋ|ਬੰਦ|ବନ୍ଦ)/i.test(effectiveLowerText);

            // For phrases like "play song X", don't treat as resume.
            const looksLikeNewSongRequest = /\b(song|gaana|gana|music|sangeet|gaane|songs)\b/i.test(effectiveLowerText) && effectiveLowerText.split(' ').length > 3;

            if (hasStopIntent) {
                closePlayer();
                const msg = 'Music stopped.';
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
                return;
            }

            if (hasPauseIntent && !hasResumeIntent) {
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'pause' } }));
                const msg = 'Music paused.';
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
                return;
            }

            if (hasResumeIntent && !looksLikeNewSongRequest) {
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'play' } }));
                const msg = 'Resuming your music.';
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
                return;
            }
        }

        // --- DIRECT MUSIC DETECTION (Bypass AI for faster response) ---
        const musicKeywords = /\b(play|bajao|chalao|lagao|sunao|song|gaana|gana|music|sangeet)\b/i;
        const musicStopWords = /\b(stop|band|ruk|pause|resume|continue)\b/i;
        
        if (musicKeywords.test(effectiveLowerText) && !musicStopWords.test(effectiveLowerText)) {
            // Extract song name by removing common command words
            let songName = effectiveLowerText
                .replace(/\b(play|please|bajao|chalao|lagao|sunao|karo|kar|do|de|mujhe|mera|meri|ek|koi|kuch|acha|accha|sa|si|wala|wali|the|a|an)\b/gi, '')
                .replace(/\b(song|gaana|gana|music|video|audio|sangeet)\b/gi, '')
                .trim();
            
            // If we have a song name (more than just stopwords remaining)
            if (songName.length > 2) {
                console.log('🎵 Direct music bypass - song detected:', songName);
                const result = await handleMusicRequest(songName);
                speak(result, detectedMood);
                return;
            }
            // If no specific song, let AI choose one (fall through to AI)
        }

        // --- INSTANT TIMER DETECTION ---
        const timerData = parseTimer(effectiveLowerText);
        if (timerData) {
            setTimer(timerData.ms, 'Timer');
            const confirmMsg = `${timerData.amount} ${timerData.unit} ka timer set!`;
            updateState({ response: confirmMsg, isThinking: false });
            speak(confirmMsg, detectedMood);
            return;
        }

        // --- INSTANT CALCULATOR ---
        const mathResult = calculateMath(effectiveLowerText);
        if (mathResult) {
            const resultText = typeof mathResult.result === 'number'
                ? `Answer hai ${mathResult.result}`
                : mathResult.result;
            updateState({ response: resultText, isThinking: false });
            speak(resultText, detectedMood);
            return;
        }

        // --- INSTANT JOKE ---
        if (effectiveLowerText.match(/\b(joke|chutkula|hanso|funny|mazak|hasao)\b/)) {
            const joke = getRandomJoke();
            updateState({ response: joke, isThinking: false });
            speak(joke, detectedMood);
            return;
        }

        // --- INSTANT QUOTE ---
        if (effectiveLowerText.match(/\b(quote|motivation|motivate|inspire|hosla|himmat)\b/)) {
            const quote = getRandomQuote();
            updateState({ response: quote, isThinking: false });
            speak(quote, detectedMood);
            return;
        }

        // --- INSTANT WEATHER ---
        const weatherMatch = effectiveLowerText.match(/(?:weather|mausam|temperature|tapman)\s*(?:of|ka|ki|in|me|mein)?\s*(\w+)?/i);
        if (effectiveLowerText.match(/\b(weather|mausam|temperature|tapman|garmi|sardi|barish)\b/)) {
            updateState({ response: "Weather check kar raha hun...", isThinking: true });
            let city = 'Delhi';
            // Try to extract city name
            const cityMatch = effectiveLowerText.match(/(?:in|ka|ki|of|me|mein)\s+(\w+)/i);
            if (cityMatch) city = cityMatch[1];
            else if (effectiveLowerText.includes('mumbai')) city = 'Mumbai';
            else if (effectiveLowerText.includes('bangalore') || effectiveLowerText.includes('bengaluru')) city = 'Bangalore';
            else if (effectiveLowerText.includes('chennai')) city = 'Chennai';
            else if (effectiveLowerText.includes('kolkata')) city = 'Kolkata';
            else if (effectiveLowerText.includes('hyderabad')) city = 'Hyderabad';
            else if (effectiveLowerText.includes('pune')) city = 'Pune';
            else if (effectiveLowerText.includes('jaipur')) city = 'Jaipur';

            const weather = await getWeather(city);
            updateState({ response: weather.text, isThinking: false });
            speak(weather.text, detectedMood);
            return;
        }

        // --- INSTANT NEWS ---
        if (effectiveLowerText.match(/\b(news|khabar|samachar|headlines|chal raha|ho raha)\b/)) {
            updateState({ response: "News fetch kar raha hun...", isThinking: true });
            let topic = 'India';
            if (effectiveLowerText.includes('sports') || effectiveLowerText.includes('khel')) topic = 'sports';
            else if (effectiveLowerText.includes('tech') || effectiveLowerText.includes('technology')) topic = 'technology';
            else if (effectiveLowerText.includes('bollywood') || effectiveLowerText.includes('entertainment')) topic = 'Bollywood';
            else if (effectiveLowerText.includes('cricket')) topic = 'cricket';

            const news = await getNews(topic);
            updateState({ response: news.text, isThinking: false });
            speak(news.text, detectedMood);
            return;
        }

        // --- INSTANT NOTE ADD ---
        const noteMatch = effectiveLowerText.match(/(?:note|yaad rakh|likh ke rakh|save kar)\s*(?:lo|do|kar|karo)?\s*(?:ki|that|:)?\s*(.+)/i);
        if (noteMatch && noteMatch[1]?.trim()) {
            const noteText = noteMatch[1].trim();
            addNote(noteText);
            const confirmMsg = `Note saved: ${noteText}`;
            updateState({ response: confirmMsg, isThinking: false });
            speak(confirmMsg, detectedMood);
            return;
        }

        // --- READ MY NOTES ---
        if (effectiveLowerText.match(/\b(notes|my notes|mere notes|notes dikha|notes bata|kya likha|kya yaad)\b/)) {
            const notes = getNotes();
            if (notes.length === 0) {
                const msg = "Koi note nahi hai abhi.";
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
            } else {
                const notesList = notes.slice(0, 5).map((n, i) => `${i + 1}. ${n.text}`).join('. ');
                const msg = `Tumhare notes: ${notesList}`;
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
            }
            return;
        }

        // --- APSIS INTRODUCTION / CAPABILITIES HELP ---
        const introPhrases = [
            'tum kaun ho',
            'tum kya kar sakte ho',
            'what are your features',
            'about yourself',
            'apsis capabilities',
            'apsis capability'
        ];
        const isIntroIntent = introPhrases.some(phrase => effectiveLowerText.includes(phrase))
            || effectiveLowerText === 'help'
            || effectiveLowerText === 'features';

        if (isIntroIntent) {
            const intro = getApsisIntroResponse(isMobileRef.current);
            updateState({ response: intro, isThinking: false });
            speak(intro, detectedMood);
            return;
        }

        // --- YESTERDAY'S CHAT / PREVIOUS CONVERSATIONS ---
        if (effectiveLowerText.match(/\b(kal|yesterday|pichli|previous|last)\b.*\b(chat|baat|conversation|bataya|kaha|discuss)/i) ||
            effectiveLowerText.match(/\b(kya|what)\b.*\b(baat|discuss|talk)\b.*\b(kal|yesterday|pichli)/i)) {
            const yesterdayChats = getYesterdayConversations();
            if (yesterdayChats.length === 0) {
                const msg = "Kal ki koi baat yaad nahi hai mujhe. Shayad kal humne baat nahi ki thi.";
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
            } else {
                const summary = yesterdayChats.slice(-5).map(c => `${c.time}: Tum ne kaha "${c.user.substring(0, 40)}"`).join('. ');
                const msg = `Haan yaad hai! Kal ki baatein: ${summary}`;
                updateState({ response: msg, isThinking: false });
                speak(msg, detectedMood);
            }
            return;
        }

        // --- APSIS INSTANT COMMAND BYPASS (Multi-language support) ---
        // Music control commands - ONLY through AI processing (via [STOP_MUSIC], [PAUSE_MUSIC], etc.)
        // Removed direct command matching to prevent random pauses from speech recognition errors

        isThinkingRef.current = true;
        updateState({ isThinking: true, mode: 'thinking', response: "Processing..." });
        clearTimeout(thinkingTimeoutRef.current);
        thinkingTimeoutRef.current = setTimeout(() => {
            if (isThinkingRef.current) {
                console.warn('⏱️ Thinking timeout hit, forcing recovery');
                isThinkingRef.current = false;
                updateState({ isThinking: false, mode: 'listening', response: 'Main ready hoon, bolo.' });
                if (!isMobileRef.current) startMic();
            }
        }, 22000);
        // DON'T stop mic during thinking - keep listening

        // Detect which language user is speaking
        const detectedLang = detectLanguage(userText);
        console.log(`🌐 User speaking in: ${detectedLang}`);

        try {
            // Build context with persistent memory
            const memoryContext = [];
            if (persistRef.current.songHistory?.length > 0) {
                const recentSongs = persistRef.current.songHistory.slice(0, 5).map(s => `${s.title} by ${s.artist}`).join(', ');
                memoryContext.push({ role: "system", content: `REMEMBERED SONGS (recently played): ${recentSongs}` });
            }

            // Add conversation history for context
            const conversationHistory = getRecentConversationsSummary();
            if (conversationHistory) {
                memoryContext.push({ role: "system", content: conversationHistory });
            }

            // Add language instruction - STRICT for Hindi
            let languageInstruction = '';
            if (detectedLang === 'hindi') {
                languageInstruction = `CRITICAL LANGUAGE RULE: User is speaking HINDI. You MUST reply 100% in HINDI only. 
DO NOT use ANY English words. Say "theek hai" not "okay", say "haan" not "yes", say "accha" not "good", say "samajh gaya" not "I understand".
Even for technical terms, use Hindi equivalents when possible. NEVER switch to English mid-sentence.
Example: "Aaj thoda garam hai" NOT "Aaj weather sunny hai".`;
            } else if (detectedLang !== 'english') {
                languageInstruction = `IMPORTANT: User is speaking in ${detectedLang.toUpperCase()}. You MUST reply in ${detectedLang.toUpperCase()} language only. Do not mix English.`;
            }

            const messages = [
                { role: "system", content: CONFIG.SYSTEM_PROMPT + (languageInstruction ? '\n\n' + languageInstruction : '') },
                ...memoryContext,
                ...memoryRef.current,
                { role: "user", content: userText }
            ];

            const aiCacheKey = `${detectedLang}|${effectiveLowerText.trim()}`;
            const aiCached = aiResponseCacheRef.current.get(aiCacheKey);
            let botText = '';

            if (aiCached && Date.now() - aiCached.at < 45000) {
                botText = aiCached.text;
                console.log('⚡ AI response cache hit');
            } else {
                if (!CONFIG.OPENROUTER_API_KEY) {
                    const missingKeyErr = new Error('OpenRouter key missing');
                    missingKeyErr.status = 401;
                    throw missingKeyErr;
                }
                const res = await fetchWithRetry("https://openrouter.ai/api/v1/chat/completions", {
                    method: "POST",
                    headers: { "Authorization": `Bearer ${CONFIG.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ model: CONFIG.MODEL, messages: messages })
                }, 1, 15000);
                if (!res.ok) {
                    let errBody = '';
                    try { errBody = await res.text(); } catch (_) {}
                    const httpErr = new Error(`OpenRouter HTTP ${res.status}`);
                    httpErr.status = res.status;
                    httpErr.body = errBody;
                    throw httpErr;
                }
                const data = await res.json();
                botText = data?.choices?.[0]?.message?.content || '';
                if (!botText) {
                    throw new Error('OpenRouter empty response');
                }
                // Cache only valid model replies, never fallback/offline placeholders.
                if (!/systems offline|network issue/i.test(botText)) {
                    aiResponseCacheRef.current.set(aiCacheKey, { at: Date.now(), text: botText });
                }
            }

            // --- CLEAN ALL TAGS: Remove [MOOD:xxx], [SEARCH_REQUIRED], etc. so nothing gets spoken out ---
            const moodTagMatch = botText.match(/\[MOOD:\s*(\w+)\s*\]/);
            let aiMood = detectedMood;
            let musicHandled = false;  // Track if music response was already set
            if (moodTagMatch) {
                aiMood = moodTagMatch[1];
                updateState({ mood: aiMood });
            }
            // Strip ALL bracket tags from response
            botText = botText.replace(/\[MOOD:\s*\w+\s*\]/gi, '').trim();

            if (botText.includes("[PLAY_SONG:")) {
                const songName = botText.match(/\[PLAY_SONG:(.*?)\]/)?.[1] || "Music";
                console.log('🎵 [PLAY_SONG] tag found, song:', songName);
                botText = await handleMusicRequest(songName);
                console.log('🎵 handleMusicRequest completed, result:', botText);
                isThinkingRef.current = false;
                musicHandled = true;  // Music already updated state with currentSong + response
            } else if (botText.includes("[STOP_MUSIC]")) {
                closePlayer();
                botText = "Music stopped. I'm here if you need anything else.";
            } else if (botText.includes("[PAUSE_MUSIC]")) {
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'pause' } }));
                botText = "Music paused.";
            } else if (botText.includes("[RESUME_MUSIC]")) {
                window.dispatchEvent(new CustomEvent('apsis-music-command', { detail: { type: 'play' } }));
                botText = "Resuming your music.";
            } else if (botText.includes("[SEARCH_REQUIRED]")) {
                const results = await searchInternet(userText);
                if (!CONFIG.OPENROUTER_API_KEY) {
                    const missingKeyErr = new Error('OpenRouter key missing');
                    missingKeyErr.status = 401;
                    throw missingKeyErr;
                }
                const finalRes = await fetchWithRetry("https://openrouter.ai/api/v1/chat/completions", {
                    method: "POST",
                    headers: { "Authorization": `Bearer ${CONFIG.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ model: CONFIG.MODEL, messages: [...messages, { role: "system", content: `LIVE RESULTS: ${results}` }] })
                }, 1, 15000);
                const finalData = await finalRes.json();
                botText = finalData.choices?.[0]?.message?.content || "No results.";
                botText = botText.replace(/\[MOOD:\s*\w+\s*\]/gi, '').trim();
            } else if (botText.includes("[GET_WEATHER:")) {
                // --- WEATHER ---
                const cityMatch = botText.match(/\[GET_WEATHER:(.*?)\]/);
                const city = cityMatch ? cityMatch[1].trim() : 'Delhi';
                const weather = await getWeather(city);
                botText = weather.text;
            } else if (botText.includes("[GET_NEWS:")) {
                // --- NEWS ---
                const topicMatch = botText.match(/\[GET_NEWS:(.*?)\]/);
                const topic = topicMatch ? topicMatch[1].trim() : 'India';
                const news = await getNews(topic);
                botText = news.text;
            } else if (botText.includes("[SET_TIMER:")) {
                // --- TIMER ---
                const timerMatch = botText.match(/\[SET_TIMER:(\d+):(.*?)\]/);
                if (timerMatch) {
                    const minutes = parseInt(timerMatch[1]);
                    const label = timerMatch[2] || 'Timer';
                    setTimer(minutes * 60000, label);
                    botText = `${minutes} minute ${label} timer set!`;
                } else {
                    botText = "Timer set!";
                }
            } else if (botText.includes("[ADD_NOTE:")) {
                // --- ADD NOTE ---
                const noteMatch = botText.match(/\[ADD_NOTE:(.*?)\]/);
                if (noteMatch) {
                    const noteText = noteMatch[1].trim();
                    addNote(noteText);
                    botText = `Note saved: "${noteText}"`;
                }
            } else if (botText.includes("[GET_NOTES]")) {
                // --- GET NOTES ---
                const notes = getNotes();
                if (notes.length === 0) {
                    botText = "Koi note nahi hai abhi.";
                } else {
                    const notesList = notes.slice(0, 5).map((n, i) => `${i + 1}. ${n.text}`).join('. ');
                    botText = `Tumhare notes: ${notesList}`;
                }
            } else if (botText.includes("[TELL_JOKE]")) {
                // --- JOKE ---
                botText = getRandomJoke();
            } else if (botText.includes("[TELL_QUOTE]")) {
                // --- QUOTE ---
                botText = getRandomQuote();
            } else if (botText.includes("[DAILY_BRIEFING]")) {
                // --- DAILY BRIEFING ---
                botText = await getDailyBriefing();
            }

            botText = botText.replace(/\[SEARCH_REQUIRED\]/g, "").replace(/\[.*?\]/g, "").trim();
            isThinkingRef.current = false;
            aiFailureCountRef.current = 0;
            clearTimeout(thinkingTimeoutRef.current);
            if (activeRef.current && botText) {
                memoryRef.current = [...memoryRef.current, { role: "user", content: userText }, { role: "assistant", content: botText }].slice(-CONFIG.MAX_MEMORY);
                persistMemory();
                // Save to conversation log for future reference
                saveToConversationLog(userText, botText);
                
                // Only update state if music wasn't handled (music already set response + currentSong)
                if (!musicHandled) {
                    updateState({ isThinking: false, response: botText });
                }
                speak(botText, aiMood);
            }
        } catch (err) {
            isThinkingRef.current = false;
            clearTimeout(thinkingTimeoutRef.current);
            aiFailureCountRef.current += 1;
            const statusCode = Number(err?.status || 0);
            const isAuthError = statusCode === 401 || /401|unauthorized|invalid api key|authentication/i.test(String(err?.message || '') + ' ' + String(err?.body || ''));
            const fallbackText = isAuthError
                ? 'AI auth issue aa raha hai. OpenRouter API key update karo, fir main normal baat karunga.'
                : getLocalFallbackReply(userText);
            const errorNote = isAuthError
                ? 'OpenRouter auth failed (401)'
                : (aiFailureCountRef.current >= 2 ? 'Network unstable' : null);
            updateState({ isThinking: false, error: errorNote, response: fallbackText });
            speak(fallbackText, detectedMood);
            if (!isMobileRef.current) startMic();
        }
    };

    useEffect(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            handleMicUnavailable(
                'Is browser me voice input support nahi hai. Chrome ya Edge latest version use karo.',
                'speech-recognition-unsupported'
            );
            return;
        }
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        // Reduce max alternatives to minimize processing
        recognition.maxAlternatives = 1;
        // MULTILINGUAL: Support ALL Indian languages - auto-detect
        // Using 'hi-IN' as base but browser will auto-detect other languages too
        recognition.lang = 'hi-IN'; // Hindi as primary, but understands Tamil, Telugu, Gujarati, etc.
        // --- ROBOT MODE: Restart mic, but NOT on mobile until user taps ---
        recognition.onend = () => {
            if (activeRef.current) {
                // MOBILE: Don't auto-restart if user hasn't tapped button
                if (isMobileRef.current && !awakeRef.current) {
                    console.log('📱 Mobile mic ended - waiting for user tap');
                    return;
                }
                // If song is playing and not awake, DON'T auto-restart
                if (state.currentSong && !awakeRef.current) {
                    console.log('🎵 Mic ended, song playing - not restarting');
                    return;
                }
                clearTimeout(micRetryRef.current);
                micRetryRef.current = setTimeout(startMic, 500);
            }
        };
        // --- ERROR RECOVERY: Auto-retry on any mic error ---
        recognition.onerror = (e) => {
            console.warn('🎤 SpeechRecognition error:', e.error);

            if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
                micBlockedRef.current = true;
                handleMicUnavailable(
                    'Microphone permission deny ho gayi hai. Browser settings me mic Allow karke phir mic button dabao.',
                    e.error
                );
                return;
            }

            if (e.error === 'audio-capture') {
                handleMicUnavailable(
                    'Mic device detect nahi ho raha. Headset ya system microphone check karo.',
                    e.error
                );
                return;
            }

            // MOBILE: Don't auto-retry if user hasn't tapped button
            if (isMobileRef.current && !awakeRef.current) {
                console.log('📱 Mobile mic error - waiting for user tap');
                return;
            }
            // If song is playing, don't retry - prevents flicker
            if (state.currentSong && !awakeRef.current) {
                console.log('🎵 Mic error during song - not retrying');
                return;
            }
            if (activeRef.current && e.error !== 'aborted') {
                clearTimeout(micRetryRef.current);
                micRetryRef.current = setTimeout(startMic, 1000);
            }
        };
        recognition.onresult = (event) => {
            // If song is playing and AI is not awake, ignore results to prevent mic flicker
            if (state.currentSong && !awakeRef.current) {
                // Only process if it looks like a wake word
                let quickCheck = '';
                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    quickCheck += event.results[i][0].transcript.toLowerCase();
                }
                const WAKE_WORDS = ['hello', 'hey'];
                if (!WAKE_WORDS.some(w => quickCheck.includes(w))) {
                    return; // Ignore non-wake-word during song playback
                }
            }

            let interimTranscript = '';
            let transcript = '';
            let bestConfidence = 0;
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const text = event.results[i][0].transcript;
                bestConfidence = Math.max(bestConfidence, event.results[i][0].confidence || 0);
                if (event.results[i].isFinal) transcript += text;
                else interimTranscript += text;
            }

            const liveText = (transcript || interimTranscript).toLowerCase().trim();
            updateState({ transcript: liveText });

            // --- ULTRA-FAST INSTANT COMMANDS (Multi-language) ---
            // DISABLED - was causing random pauses. User must use full processText flow.
            // Commands only work via wake word + AI processing now.
            /*
            if (activeRef.current && state.currentSong && awakeRef.current) {
                // Commands disabled to prevent random pauses
            }
            */

            if (!activeRef.current || isSpeakingRef.current || isThinkingRef.current || window.speechSynthesis.speaking) return;

            // --- ANTI-ECHO COOLDOWN: Ignore input for 1.5s after AI stops speaking ---
            const timeSinceLastSpeak = Date.now() - lastSpeakEndRef.current;
            if (timeSinceLastSpeak < 1500) {
                console.log('🔇 Ignoring input during cooldown period');
                return;
            }

            // --- SELF-VOICE FILTER: ignore transcript that matches recent bot speech ---
            if (isLikelySelfEcho(liveText)) {
                console.log('🛡️ Ignored self-voice echo:', liveText);
                return;
            }

            // --- WAKE WORD: Simple words to activate (robot mode) ---
            const isSongActive = state.currentSong !== null;
            const WAKE_WORDS = ['hello', 'hey'];
            const hasWakeWord = WAKE_WORDS.some(w => liveText.includes(w));

            if (!awakeRef.current) {
                if (hasWakeWord) {
                    awakeRef.current = true;
                    updateState({ isAwake: true, mode: 'listening', transcript: '' });
                    speak('Haan, bolo!');
                }
                return;
            }

            const commandTriggers = ['stop', 'pause', 'resume', 'next', 'play', 'band', 'roko', 'chalao', 'volume', 'remind', 'yaad', 'ruk', 'rok', 'thehar', 'chala', 'bajao', 'hatao', 'shuru', 'aage', 'wait', 'hold'];
            const isCommand = commandTriggers.some(t => transcript.toLowerCase().includes(t));

            const genericCommandPattern = /(pause|resume|continue|play|stop|band|ruk|roko|weather|mausam|news|khabar|timer|alarm|note|yaad|volume|joke|quote|song|music|gaana|gana|न्यूज़|मौसम|रोक|चालू|बंद|resume|தொடர்|நிறுத்து|ఆపు|కొనసాగు|બંધ|ચાલુ|ನಿಲ್ಲಿಸು|ಮುಂದುವರಿಸಿ|നിർത്തു|തുടരു|ਰੋਕ|ਚਾਲੂ|ବନ୍ଦ|ଜାରି)/i;
            const directPlaybackPattern = /(pause|resume|continue|stop|play|band|ruk|roko|चालू|बंद|रोक|தொடர்|நிறுத்து|ఆపు|కొనసాగు|બંધ|ચાલુ|ನಿಲ್ಲಿಸು|ಮುಂದುವರಿಸಿ|നിർത്തു|തുടരു|ਰੋਕ|ਚਾਲੂ|ବନ୍ଦ|ଜାରି)/i;
            const hasGenericCommandSignal = genericCommandPattern.test(liveText);
            const hasDirectPlaybackSignal = directPlaybackPattern.test(liveText);
            const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;

            // When song is playing, be MORE strict about what counts as valid input
            // This prevents mic on-off flicker on mobile
            const isLikelyBackgroundNoise = isSongActive && !hasWakeWord && !isCommand && transcript.split(' ').length < 4;
            if (isLikelyBackgroundNoise || (isSongActive && transcript.length < 10)) {
                // Don't process, but also don't restart mic immediately
                return;
            }

            // During song playback: ignore likely lip-sync/noise and confirm ambiguous commands
            if (isSongActive) {
                // If no command signal, it's likely lyrics/lip-sync/background speech
                if (!hasGenericCommandSignal && !hasWakeWord) {
                    console.log('🎵 Ignored likely lip-sync/background while music is playing');
                    return;
                }

                const isLowConfidence = bestConfidence > 0 && bestConfidence < 0.58;
                const looksAmbiguousCommand = hasGenericCommandSignal && !hasDirectPlaybackSignal && (wordCount < 3 || transcript.trim().length < 16 || isLowConfidence);

                if (looksAmbiguousCommand) {
                    pendingCommandRef.current = { command: transcript.trim(), at: Date.now() };
                    const askMsg = 'Mujhe sure nahi hua. Kya ye command run karni hai? Haan ya na bolo.';
                    updateState({ response: askMsg });
                    speak(askMsg);
                    return;
                }
            }

            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = setTimeout(() => {
                if (activeRef.current && awakeRef.current && transcript.trim() && !isSpeakingRef.current && !isThinkingRef.current) getAIResponse(transcript);
            }, 600); // Faster response - 600ms
        };
        recognitionRef.current = recognition;
    }, [state.listenLang, state.response, state.currentSong, handleMicUnavailable, startMic, isLikelySelfEcho]);

    // --- SELF-HEAL WATCHDOG: if mic gets stuck, auto-recover on desktop ---
    useEffect(() => {
        const watchdog = setInterval(() => {
            if (!activeRef.current) return;
            if (isMobileRef.current) return;
            if (state.currentSong && !awakeRef.current) return;
            if (isSpeakingRef.current || isThinkingRef.current) return;

            const shouldBeListening = awakeRef.current;
            if (shouldBeListening) {
                const idleFor = Date.now() - lastSpeakEndRef.current;
                if (idleFor > 4000) {
                    try {
                        startMic();
                    } catch (e) {
                        console.warn('Watchdog mic restart failed', e);
                    }
                }
            }
        }, 3500);

        return () => clearInterval(watchdog);
    }, [state.currentSong, startMic]);

    const closePlayer = () => {
        updateState({ currentSong: null });
        // MOBILE: Keep mic OFF after closing player
        if (isMobileRef.current) {
            awakeRef.current = false;
            updateState({ isAwake: false, mode: 'standby' });
            console.log('📱 Mobile: Player closed - tap mic to speak');
        } else {
            // DESKTOP: Reset awake state and restart mic after closing player
            awakeRef.current = true;
            updateState({ isAwake: true });
            setTimeout(() => startMic(), 300);
        }
    };

    const toggleBoot = () => {
        if (!state.isActive) {
            activeRef.current = true;
            updateState({ isActive: true, mode: 'standby', response: '' });
            startMic();
        } else {
            activeRef.current = false; awakeRef.current = false;
            synthRef.current.cancel(); stopMic();
            clearTimeout(micRetryRef.current);
            updateState({ isActive: false, isAwake: false, mode: 'off', currentSong: null, proactiveMsg: null });
        }
    };

    // --- AUTO-BOOT: Robot starts itself on page load ---
    // On MOBILE: Mic stays OFF until user taps button (saves battery, no flicker)
    // On DESKTOP: Auto-start mic and listening
    useEffect(() => {
        if (!bootedRef.current) {
            bootedRef.current = true;
            setTimeout(() => {
                activeRef.current = true;
                const bootWelcome = getBootWelcomeMessage();

                if (isMobileRef.current) {
                    // MOBILE: Don't auto-start mic - wait for user tap
                    awakeRef.current = false;
                    updateState({ isActive: true, isAwake: false, mode: 'standby', response: `${bootWelcome} Mic button dabao aur main turant sununga.` });
                    console.log('📱 Mobile detected - mic OFF, tap button to start');
                } else {
                    // DESKTOP: Start in standby and wait for Hey/Hello wake word
                    awakeRef.current = false;
                    updateState({ isActive: true, isAwake: false, mode: 'standby', response: bootWelcome });
                    startMic();
                }
            }, 1500);
        }
        return () => clearTimeout(micRetryRef.current);
    }, [startMic]);

    // --- SONG FINISHED: Ask user if they want related songs ---
    useEffect(() => {
        const handleSongFinished = (e) => {
            const { title, artist, mood: finishedMood } = e.detail || {};
            console.log('🎵 Song finished event received:', title, artist);

            // Wait a moment, auto-play mood-based related song, then ask user.
            setTimeout(() => {
                if (!activeRef.current) return;

                const followupQuery = getMoodBasedFollowupSongQuery(title, artist, finishedMood || state.mood);
                handleMusicRequest(followupQuery).catch((err) => {
                    console.warn('Auto follow-up song failed:', err);
                });

                // Multi-language responses based on listenLang setting
                const lang = state.listenLang || 'en-IN';
                let askMsg = '';

                if (lang.startsWith('hi') || lang === 'en-IN') {
                    // Hindi/Hinglish
                    askMsg = `${title || 'Ye gaana'} khatam ho gaya. Iske jaisa next gaana laga diya. Kya aap aur gaane sunna chahoge?`;
                } else if (lang.startsWith('ta')) {
                    // Tamil
                    askMsg = `${title || 'Pāṭṭu'} muḍintatu. Idhukku similar next pāṭṭu play panniten. Innum pāṭṭu vēṇumā?`;
                } else if (lang.startsWith('te')) {
                    // Telugu
                    askMsg = `${title || 'Pāṭa'} aipōyindi. Dīniki similar next pāṭa play chēsānu. Inkā pāṭalu vinālā?`;
                } else if (lang.startsWith('gu')) {
                    // Gujarati
                    askMsg = `${title || 'Gīt'} pūruṁ thayuṁ. Ā jevuṁ next gīt chalū karyuṁ che. Haju gīt sāṁbhaḷvā chho?`;
                } else if (lang.startsWith('mr')) {
                    // Marathi
                    askMsg = `${title || 'Gāṇa'} sampala. Tyā sārkhach pudhcha gāṇa lavla. Ajun gāṇi aikāychi kā?`;
                } else if (lang.startsWith('bn')) {
                    // Bengali
                    askMsg = `${title || 'Gān'} śēṣ hayēchē. Ērōkom next gān calu korechi. Āro gān śunte cāo?`;
                } else if (lang.startsWith('kn')) {
                    // Kannada
                    askMsg = `${title || 'Hāḍu'} mugitu. Idakke similar next hāḍu hākiddēne. Innū hāḍu kēḷabēkā?`;
                } else if (lang.startsWith('ml')) {
                    // Malayalam
                    askMsg = `${title || 'Pāṭṭu'} tīrṇu. Itin samanamāya aṭutta pāṭṭu play cheythu. Iniyum pāṭṭu vēṇō?`;
                } else if (lang.startsWith('pa')) {
                    // Punjabi
                    askMsg = `${title || 'Gānā'} mukk giā. Ise vargā aglā gānā la dittā. Hor gāne suṇne ne?`;
                } else {
                    // English default
                    askMsg = `${title || 'This song'} has finished. I played a similar next track. Would you like to continue listening?`;
                }

                updateState({ response: askMsg, isAwake: true });
                awakeRef.current = true; // Reset awake so user can respond without wake word
                speak(askMsg);
            }, 1000);
        };

        window.addEventListener('apsis-song-finished', handleSongFinished);
        return () => window.removeEventListener('apsis-song-finished', handleSongFinished);
    }, [state.listenLang, state.mood, speak]);

    // --- SONG ERROR: Notify user if song can't play ---
    useEffect(() => {
        const handleSongError = (e) => {
            const { title } = e.detail || {};
            console.log('❌ Song error event received:', title);

            if (!activeRef.current) return;

            const lang = state.listenLang || 'en-IN';
            let errorMsg = '';

            if (lang.startsWith('hi') || lang === 'en-IN') {
                errorMsg = `Sorry, "${title || 'ye gaana'}" play nahi ho pa raha hai. Koi aur gaana try karo.`;
            } else {
                errorMsg = `Sorry, "${title || 'this song'}" cannot be played. It may be restricted. Try another song.`;
            }

            updateState({ response: errorMsg, isAwake: true });
            awakeRef.current = true; // Reset awake so user can respond without wake word
            speak(errorMsg);
        };

        window.addEventListener('apsis-song-error', handleSongError);
        return () => window.removeEventListener('apsis-song-error', handleSongError);
    }, [state.listenLang, speak]);

    return {
        ...state,
        isMobile: isMobileRef.current,
        toggleBoot,
        setListenLang,
        closePlayer,
        dismissReminder,
        forceWake: () => {
            // MOBILE: Toggle mic ON/OFF
            // DESKTOP: Always start mic
            if (isMobileRef.current && awakeRef.current) {
                // Mobile + already awake = TURN OFF mic
                console.log('📱 Mobile: Turning mic OFF');
                awakeRef.current = false;
                updateState({ isAwake: false, mode: 'standby', transcript: '' });
                stopMic();
                return;
            }

            // Turn ON mic (both desktop and mobile when not awake)
            console.log('👆 Force wake triggered - starting mic');
            micBlockedRef.current = false;
            awakeRef.current = true;
            updateState({ isAwake: true, mode: 'listening', transcript: '', response: "Haan, bolo..." });
            // Stop any existing recognition first, then start fresh
            try { recognitionRef.current.stop(); } catch (e) { }
            setTimeout(async () => {
                const allowed = await ensureMicPermission();
                if (allowed) {
                    startMic();
                }
            }, 200);
        }
    };
};
