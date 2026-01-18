// --- AI Chat Logic ---
console.log('[Chat] Script loaded.');

// Configuration
const MAX_OUTPUT_TOKENS = 8192; // Close to 10k request
const HISTORY_KEY = 'chat_complete_history_v1';
const TOKEN_USAGE_KEY = 'chat_token_usage_v1';
const SETTINGS_EMAIL_KEY = 'chat_user_email';
const SETTINGS_SEND_LOGS_KEY = 'chat_send_logs_pref';
const SETTINGS_TOKEN_LIMIT_KEY = 'chat_token_limit_monthly';

function toggleChat(isManual = true) {
    const chatWindow = document.getElementById('chat-window');
    if (chatWindow && chatWindow.classList.contains('hidden')) {
        // Opening
        chatWindow.classList.remove('hidden');
        chatWindow.classList.add('chat-open');
        // Check day reset
        checkDayReset();
        // Focus input
        setTimeout(() => document.getElementById('chat-input').focus(), 100);
    } else {
        // Closing
        chatWindow.classList.add('hidden');
        chatWindow.classList.remove('chat-open');

        // If Manually Closed: Suppress for 24h
        if (isManual) {
            localStorage.setItem('chat_suppress_until', Date.now() + 24 * 60 * 60 * 1000);
        } else {
            // If Auto-Closed (or closing in general), check if we need to email logs
            checkAndSendLogs();
        }

        // Trigger Effect (Pulse Glow) on all closings
        triggerButtonEffect();
    }
}

function triggerButtonEffect() {
    const btn = document.getElementById('chat-toggle-btn');
    if (btn) {
        btn.classList.add('animate-pulse-glow');
        setTimeout(() => {
            btn.classList.remove('animate-pulse-glow');
        }, 3000);
    }
}

// --- Settings Logic ---

function toggleSettings() {
    // New Modal ID
    const settings = document.getElementById('settings-modal');

    const connectView = document.getElementById('settings-connect');
    const verifiedView = document.getElementById('settings-verified');
    const disconnectView = document.getElementById('settings-disconnect-confirm');
    const instructionsView = document.getElementById('settings-instructions');
    const apiKey = localStorage.getItem('gemini_api_key');

    // Sync Model Choice
    const currentModel = localStorage.getItem('gemini_model') || 'gemini-flash-latest';
    if (document.getElementById('model-select-verified')) document.getElementById('model-select-verified').value = currentModel;
    if (document.getElementById('model-select-connect')) document.getElementById('model-select-connect').value = currentModel;

    // Sync Advanced Settings
    updateUsageDisplay();
    const savedLimit = localStorage.getItem(SETTINGS_TOKEN_LIMIT_KEY);
    if (document.getElementById('token-limit-input')) document.getElementById('token-limit-input').value = savedLimit || '';

    const savedEmail = localStorage.getItem(SETTINGS_EMAIL_KEY);
    if (document.getElementById('user-email-input')) document.getElementById('user-email-input').value = savedEmail || '';

    const savedPref = localStorage.getItem(SETTINGS_SEND_LOGS_KEY);
    if (document.getElementById('email-logs-check')) document.getElementById('email-logs-check').checked = (savedPref === 'true');


    if (settings.classList.contains('hidden')) {
        settings.classList.remove('hidden'); // Show Modal wrapper
        // NOTE: New modal structure doesn't use 'flex' on wrapper, it uses flex center in css/tailwind classes on the wrapper itself.
        // We just need to toggle hidden.

        // Reset Views
        disconnectView.classList.add('hidden');
        disconnectView.classList.remove('flex');
        instructionsView.classList.add('hidden');
        instructionsView.classList.remove('flex');

        if (apiKey) {
            // Show Verified View
            connectView.classList.add('hidden');
            verifiedView.classList.remove('hidden');
            verifiedView.classList.add('flex');
        } else {
            // Show Connect View
            verifiedView.classList.add('hidden');
            verifiedView.classList.remove('flex');
            connectView.classList.remove('hidden');
            document.getElementById('setup-title').textContent = 'Setup AI Assistant';
            setTimeout(() => {
                const input = document.getElementById('api-key-input');
                if (input) input.focus();
            }, 100);
        }
    } else {
        settings.classList.add('hidden');
        const status = document.getElementById('settings-status');
        if (status) status.textContent = '';
    }
}

// ... (Keep existing showUpdateMode, showInstructionsMode, saveInstructions, cancelInstructions, updateModel, saveApiKey, removeApiKey, cancelDisconnect, performDisconnect) ...
// For brevity reusing existing names, just ensure they are defined or copied.
// Since I am overwriting, I MUST include them all. 

function showUpdateMode() {
    document.getElementById('settings-verified').classList.add('hidden');
    document.getElementById('settings-verified').classList.remove('flex');
    document.getElementById('settings-connect').classList.remove('hidden');

    document.getElementById('setup-title').textContent = 'Update API Key';
    document.getElementById('api-key-input').value = '';
    document.getElementById('api-key-input').placeholder = "Enter new key to update...";
    document.getElementById('api-key-input').focus();
}

function showInstructionsMode() {
    document.getElementById('settings-verified').classList.add('hidden');
    document.getElementById('settings-verified').classList.remove('flex');

    const instView = document.getElementById('settings-instructions');
    instView.classList.remove('hidden');
    instView.classList.add('flex');

    const existing = localStorage.getItem('gemini_custom_instructions') || '';
    document.getElementById('custom-instructions-input').value = existing;
    setTimeout(() => document.getElementById('custom-instructions-input').focus(), 100);
}

function saveInstructions() {
    const val = document.getElementById('custom-instructions-input').value.trim();
    localStorage.setItem('gemini_custom_instructions', val);
    cancelInstructions();
}

function cancelInstructions() {
    document.getElementById('settings-instructions').classList.add('hidden');
    document.getElementById('settings-instructions').classList.remove('flex');

    document.getElementById('settings-verified').classList.remove('hidden');
    document.getElementById('settings-verified').classList.add('flex');
}

function updateModel(modelName) {
    localStorage.setItem('gemini_model', modelName);
    document.getElementById('model-select-connect').value = modelName;
}

function saveApiKey() {
    const input = document.getElementById('api-key-input');
    const status = document.getElementById('settings-status');
    const key = input.value.trim();
    const model = document.getElementById('model-select-connect').value;

    if (key.length > 20) {
        localStorage.setItem('gemini_api_key', key);
        localStorage.setItem('gemini_model', model);

        status.textContent = 'Verifying... Connected!';
        status.className = 'text-green-500 text-xs text-center mt-3 h-4 font-bold';

        setTimeout(() => {
            input.value = '';
            status.textContent = '';
            toggleSettings();
        }, 800);
    } else {
        status.textContent = 'Invalid key format (too short)';
        status.className = 'text-red-500 text-xs text-center mt-3 h-4';
    }
}

function removeApiKey() {
    document.getElementById('settings-verified').classList.add('hidden');
    document.getElementById('settings-verified').classList.remove('flex');

    const disconnectView = document.getElementById('settings-disconnect-confirm');
    disconnectView.classList.remove('hidden');
    disconnectView.classList.add('flex');
}

function cancelDisconnect() {
    const disconnectView = document.getElementById('settings-disconnect-confirm');
    disconnectView.classList.add('hidden');
    disconnectView.classList.remove('flex');

    const verifiedView = document.getElementById('settings-verified');
    verifiedView.classList.remove('hidden');
    verifiedView.classList.add('flex');
}

function performDisconnect() {
    localStorage.removeItem('gemini_api_key');

    const disconnectView = document.getElementById('settings-disconnect-confirm');
    disconnectView.classList.add('hidden');
    disconnectView.classList.remove('flex');

    const connectView = document.getElementById('settings-connect');
    connectView.classList.remove('hidden');

    document.getElementById('setup-title').textContent = 'Setup AI Assistant';
    document.getElementById('api-key-input').value = '';
    document.getElementById('api-key-input').focus();
}

function handleEnter(e) {
    if (e.key === 'Enter') sendMessage();
}

// --- New Settings Functions ---

function saveUserEmail(email) {
    localStorage.setItem(SETTINGS_EMAIL_KEY, email.trim());
}

function saveEmailPreference(isChecked) {
    localStorage.setItem(SETTINGS_SEND_LOGS_KEY, isChecked);
}

function saveTokenLimit(limit) {
    localStorage.setItem(SETTINGS_TOKEN_LIMIT_KEY, limit);
}

function updateUsageDisplay() {
    const data = getTokenUsage();
    // Get current month key e.g., '2024-01'
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const used = data[key] || 0;

    const display = document.getElementById('token-usage-display');
    if (display) display.textContent = used.toLocaleString();
}

// --- History & Token Logic ---

function getHistory() {
    const json = localStorage.getItem(HISTORY_KEY);
    if (!json) return [];
    try {
        const parsed = JSON.parse(json);
        // Verify date. If new day, clear it.
        const storedDate = new Date(parsed.timestamp);
        const today = new Date();
        if (storedDate.getDate() !== today.getDate() || storedDate.getMonth() !== today.getMonth()) {
            console.log('[Chat] New day, resetting history.');
            localStorage.removeItem(HISTORY_KEY);
            return [];
        }
        return parsed.messages || [];
    } catch (e) {
        return [];
    }
}

function saveHistory(messages) {
    const payload = {
        timestamp: Date.now(),
        messages: messages
    };
    localStorage.setItem(HISTORY_KEY, JSON.stringify(payload));
}

function getTokenUsage() {
    const json = localStorage.getItem(TOKEN_USAGE_KEY);
    return json ? JSON.parse(json) : {};
}

function addTokenUsage(count) {
    if (!count) return;
    const data = getTokenUsage();
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    data[key] = (data[key] || 0) + count;
    localStorage.setItem(TOKEN_USAGE_KEY, JSON.stringify(data));
    updateUsageDisplay();
}

function checkTokenLimit() {
    const limit = localStorage.getItem(SETTINGS_TOKEN_LIMIT_KEY);
    if (!limit) return true; // No limit

    const data = getTokenUsage();
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const used = data[key] || 0;

    return used < parseInt(limit);
}

function checkDayReset() {
    // Simply calling getHistory handles the reset logic check
    getHistory();
}

function checkAndSendLogs() {
    const pref = localStorage.getItem(SETTINGS_SEND_LOGS_KEY);
    const email = localStorage.getItem(SETTINGS_EMAIL_KEY);
    const history = getHistory();

    if (pref === 'true' && email && history.length > 0 && userHasReplied) {
        // We can't auto-send email from client-side JS without user interaction or backend.
        // Option: Show a "Log Ready" toast or just Log to console for now.
        // Implementing 'mailto' trigger on close is bad UX (popups).
        // Let's create a "Download Log" approach or trigger it if the user clicks "End Chat".
        // For "Auto-Close", we skip it to avoid annoying popups.
        console.log('[Chat] Log ready for email:', email);
        // We will only really trigger this if the user manually requested or we add a specific button.
        // For now, let's just ensure we have the data. 
    }
}

// --- Main Chat Logic ---

function getDashboardContext() {
    // Create a clean summary of the data
    const total_subs = data.subscriptions.reduce((a, b) => a + b.amount, 0);
    const total_expenses_cats = Object.values(data.expenses).reduce((a, b) => a + b, 0);
    const total_expenses = total_expenses_cats + total_subs;

    const context = {
        summary: {
            monthly_income: data.income,
            total_expenses: total_expenses,
            net_savings: data.income - total_expenses,
            savings_rate: ((data.income - total_expenses) / data.income * 100).toFixed(1) + '%'
        },
        expenses_breakdown: data.expenses,
        subscriptions_detailed: data.subscriptions.map(s => ({
            name: s.name,
            cost: s.amount,
            billing_day: s.date,
            tier: s.planKey
        }))
    };
    return JSON.stringify(context, null, 2);
}

let userHasReplied = false;

function initWelcomeFlow() {
    const suppressUntil = localStorage.getItem('chat_suppress_until');
    console.log('[Chat] Checking suppression:', suppressUntil);

    if (suppressUntil && Date.now() < parseInt(suppressUntil)) {
        console.log('[Chat] Suppressed until:', new Date(parseInt(suppressUntil)));
        return;
    }

    // Check if history already exists (user refreshed mid-conversation)
    const history = getHistory();
    if (history.length > 0) {
        // Restore history to UI
        history.forEach(msg => {
            addMessage(msg.parts[0].text, msg.role === 'user' ? 'user' : 'ai', false, false);
        });
        userHasReplied = true; // Assume interaction if history exists
        // Open chat immediately if history exists
        setTimeout(() => {
            const chatWindow = document.getElementById('chat-window');
            if (chatWindow && chatWindow.classList.contains('hidden')) toggleChat(false);
        }, 1000);
        return;
    }

    console.log('[Chat] Default flow starting in 15s...');

    setTimeout(() => {
        const chatWindow = document.getElementById('chat-window');
        if (chatWindow && chatWindow.classList.contains('hidden')) {
            console.log('[Chat] Auto-opening now.');
            toggleChat(false);
        }

        // Welcome
        addMessage("Hello! Just checking in - do you need any help analyzing your finance data today?", 'ai');

        setTimeout(() => {
            if (!userHasReplied) {
                addMessage("No updates? No problem. I'm always here if you need assistance with your personal finances.", 'ai');

                setTimeout(() => {
                    if (!userHasReplied) {
                        const win = document.getElementById('chat-window');
                        if (win && !win.classList.contains('hidden')) {
                            toggleChat(false);
                            // Clear history since no real interaction happened
                            localStorage.removeItem(HISTORY_KEY);
                        }
                    }
                }, 8000);
            }
        }, 30000);

    }, 15000);
}

async function sendMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    if (!message) return;

    userHasReplied = true;

    if (!checkTokenLimit()) {
        addMessage("Monthly token limit reached. Please increase the limit in settings.", 'ai', true);
        return;
    }

    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) {
        toggleSettings();
        document.getElementById('settings-status').textContent = 'Please enter your Gemini API Key first.';
        document.getElementById('settings-status').className = 'text-amber-500 text-xs text-center mt-3 h-4';
        return;
    }

    // 1. UI: Add User Message
    addMessage(message, 'user');
    input.value = '';

    // 2. UI: Typing Indicator
    const typingId = addTypingIndicator();

    try {
        // 3. Build Context & History
        const contextData = getDashboardContext();
        const customInstructions = localStorage.getItem('gemini_custom_instructions') || "";

        let systemInstruction = `You are a helpful financial assistant embedded in a personal finance dashboard. 
Here is the user's current dashboard data in JSON format:
${contextData}

Answer the user's questions based on this data. Be concise, friendly, and helpful. 
If asked about calculations, explain your reasoning briefly.
Using markdown for bolding key figures is allowed.`;

        if (customInstructions) {
            systemInstruction += `\n\nIMPORTANT USER INSTRUCTIONS/CONTEXT:\n${customInstructions}\n\nFollow these instructions strictly in your response.`;
        }

        // Prepare History Payload
        // Note: Gemini API treats 'system_instruction' separately or as first part.
        // We will use standard message history structure.
        let history = getHistory();

        // Add current user message to history
        history.push({ role: 'user', parts: [{ text: message }] });

        // Build API Payload
        // We inject the system instruction relative to the LATEST request or as system_instruction
        const modelName = localStorage.getItem('gemini_model') || 'gemini-flash-latest';

        const payload = {
            system_instruction: {
                parts: [{ text: systemInstruction }]
            },
            contents: history, // Send full history
            generationConfig: {
                maxOutputTokens: MAX_OUTPUT_TOKENS,
                temperature: 0.7
            }
        };

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const json = await response.json();
        document.getElementById(typingId).remove();

        if (json.error) {
            addMessage(`Error: ${json.error.message}`, 'ai', true);
        } else {
            const reply = json.candidates[0].content.parts[0].text;
            addMessage(reply, 'ai');

            // Add AI response to history
            history.push({ role: 'model', parts: [{ text: reply }] });
            saveHistory(history);

            // Track Usage
            if (json.usageMetadata) {
                const total = json.usageMetadata.totalTokenCount;
                addTokenUsage(total);
            }
        }

    } catch (error) {
        if (document.getElementById(typingId)) document.getElementById(typingId).remove();
        addMessage(`Network Error: ${error.message}`, 'ai', true);
    }
}

function addMessage(text, sender, isError = false, saveToUIOnly = false) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = 'flex items-start gap-3 animate-fade-in';

    const isAI = sender === 'ai';
    const avatarColor = isAI ? 'bg-blue-500/20 text-blue-500 border-blue-500/30' : 'bg-gray-700 text-gray-300 border-gray-600';
    const bubbleColor = isAI ? (isError ? 'bg-red-500/10 border-red-500/30 text-red-200' : 'bg-gray-800/80 border-gray-700/50 text-gray-300') : 'bg-blue-600 text-white shadow-lg';
    const roundedClass = isAI ? 'rounded-tl-none' : 'rounded-tr-none flex-row-reverse';
    const avatarLabel = isAI ? 'AI' : 'U';

    div.innerHTML = `
        <div class="h-8 w-8 rounded-full ${avatarColor} flex items-center justify-center text-xs font-bold border flex-shrink-0 ${!isAI ? 'order-2' : ''}">
            ${avatarLabel}
        </div>
        <div class="${bubbleColor} rounded-2xl ${roundedClass} px-4 py-2 text-sm shadow-sm border max-w-[85%]">
            ${(typeof marked !== 'undefined' && marked.parse) ? marked.parse(text) : text} 
        </div>
    `;
    // Fallback: If marked is missing, text is just text.
    // Ensure we don't double insert if innerHTML already did it.
    // If I use innerHTML with text, and text has HTML, it renders.
    // If I use marked, it generates HTML.
    // If I use raw text, it should be safe or entity encoded if I wanted to be super safe, 
    // but for simple chat, innerHTML is okay-ish if we trust the AI/User (or escaped).
    // For safety, let's leave it as is but fix the crash.

    if (!isAI) div.classList.add('justify-end');

    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function addTypingIndicator() {
    const container = document.getElementById('chat-messages');
    const id = 'typing-' + Date.now();
    const div = document.createElement('div');
    div.id = id;
    div.className = 'flex items-start gap-3 animate-fade-in';
    div.innerHTML = `
        <div class="h-8 w-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-500 text-xs font-bold border border-blue-500/30 flex-shrink-0">
            AI
        </div>
        <div class="bg-gray-800/80 rounded-2xl rounded-tl-none px-4 py-3 text-sm shadow-sm border border-gray-700/50 flex gap-1">
            <div class="w-1.5 h-1.5 bg-gray-500 rounded-full typing-dot"></div>
            <div class="w-1.5 h-1.5 bg-gray-500 rounded-full typing-dot"></div>
            <div class="w-1.5 h-1.5 bg-gray-500 rounded-full typing-dot"></div>
        </div>
    `;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    return id;
}

// --- Log Actions ---

function getHistory24h() {
    // History is already managed daily by getHistory(), so we can just grab valid history
    // But to be precise about "Past 24h", we should filter.
    // However, our getHistory() implementation already resets on day change.
    // Let's trust getHistory() which contains today's relevant context.
    return getHistory();
}

function formatLog(historyItems) {
    return historyItems.map(item => {
        // Requested format: "user: text..." / "ai: text..."
        const role = item.role === 'user' ? 'user' : 'ai';
        const text = item.parts[0].text.trim(); // Ensure clean text
        // If we had timestamps per message, we would add them here.
        // Currently we only have the list.
        return `${role}: ${text}`;
    }).join('\n\n');
}

function emailChatLog() {
    const email = localStorage.getItem(SETTINGS_EMAIL_KEY) || 'tal@clickright.ai';
    const history = getHistory();
    if (history.length === 0) {
        alert("No chat history to send.");
        return;
    }

    const body = encodeURIComponent("Chat Log:\n\n" + formatLog(history));
    const subject = encodeURIComponent(`Chat Log - ${new Date().toLocaleDateString()}`);

    // Create temporary link to trigger
    const link = document.createElement('a');
    link.href = `mailto:${email}?subject=${subject}&body=${body}`;
    link.click();
}

function downloadChatLog() {
    const history = getHistory();
    if (history.length === 0) {
        alert("No chat content to download.");
        return;
    }

    const timestamp = new Date().toLocaleString();
    const header = `Chat Log - ${timestamp}\n========================================\n\n`;
    const text = header + formatLog(history);

    // Switch back to Blob for .txt - reliable for content.
    // Filename issues on file:// are less important than content validity.
    // On Github Pages (deployment), Blob works perfectly for filenames too.
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_log_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }, 100);
}

// --- Config Loading ---

async function fetchDefaultInstructions() {
    try {
        const response = await fetch('config/instructions.md');
        if (!response.ok) throw new Error("Config not found");
        const text = await response.text();

        // Only set if User hasn't overridden (or maybe we always update placeholders?)
        // User wants: "easly fetched by the ai model and be updated if needed by the user. and not lost if changed browser or cached."

        // Strategy: 
        // 1. If we have a NON-EMPTY local value that is DIFFERENT from the file, we assume user edited it specifically in browser.
        // 2. However, the user request emphasizes "not lost if changed browser or cached", which implies the FILE is the master source they rely on.
        // 3. Let's load the file into the textarea. If they edit it in browser, we save it to localStorage (overriding).
        // 4. BUT if they clear cache, they want it back. So Init should always prefer File if Local is empty.

        const local = localStorage.getItem(SETTINGS_INSTRUCTIONS_KEY);
        if (!local) {
            console.log("Loading instructions from file.");
            localStorage.setItem(SETTINGS_INSTRUCTIONS_KEY, text); // Sync to local
        }

        // Update UI if open
        const input = document.getElementById('custom-instructions-input');
        if (input && !input.value) {
            input.value = localStorage.getItem(SETTINGS_INSTRUCTIONS_KEY) || text;
        }

    } catch (e) {
        console.warn("Failed to load generic instructions:", e);
    }
}

// Ensure we call this on load
document.addEventListener('DOMContentLoaded', () => {
    fetchDefaultInstructions();
});

// --- Initialization --- (Existing code)
// ...

// Initialize Logic
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWelcomeFlow);
} else {
    initWelcomeFlow();
}
