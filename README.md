# ✨ SmartTone - Premium AI Voice Translator ✨

SmartTone is a premium, high-fidelity, and highly interactive **AI Voice-to-Voice Translator** that handles real-time voice capture, intelligent context-aware translation, and natural voice synthesis. Built with a stunning **Deep Obsidian-Plum & Sunburst Gold** glassmorphism interface, it provides a seamless visual and vocal translation experience.

Designed for visual excellence and optimal responsive performance, the application functions out-of-the-box using the free **MyMemory Translation API**, and dynamically upgrades to context-aware translation powered by the **Google Gemini AI LLM** when configured with an API key.

---

## 📸 Interface Design & Aesthetics

The interface is inspired by high-end mobile translation mockups, featuring:
*   **Color Theme**: Deep rich grape/plum backdrop (`hsl(260, 28%, 10%)`) with warm, glowing background spotlights in **Amethyst Violet** (`hsl(275, 80%, 65%)`) and **Sunburst Gold** (`hsl(45, 95%, 55%)`).
*   **Micro-Animations**: Keyframe-pulsing halos behind interactive states, smooth slide-ins, and gold glowing wave indicators that pulse dynamically during recording and loading overlays.
*   **Conversational History (Screen 4 Fidelity)**: Redesigned translation history logs that stack source language queries (white text, native flags, dark transparent backing) and translated responses (warm amber-gold text, native flags, golden-tinted backing) in conversational speech bubbles.
*   **Minimalist Stop-Action Microphone**: A solid white circle backdrop (`#ffffff`) with high-contrast icon states (standard microphone icon for idle; solid gold stop square icon and dashed outer glowing rings when recording).
*   **Warm Lavender Light Mode**: A sleek theme toggle switches the entire UI to a frosted glass light-mode backdrop (`rgba(255,255,255,0.75)`) styled with soft royal amethyst and warm gold accents.

---

## 🚀 Key Features

*   🎤 **Speech-to-Text (STT)**: Built on the HTML5 **Web Speech API** for precise local vocal transcription. Supports multi-dialect captures:
    *   English (US / UK)
    *   Hindi (हिन्दी)
    *   Tamil (தமிழ்)
    *   Telugu (తెలుగు)
    *   Kannada (ಕನ್ನಡ)
*   🗣️ **Text-to-Speech (TTS) Voice Synthesis**: Dynamic local voice lookup populated directly by browser engines, featuring speech speed (rate) and vocal pitch sliders.
*   🔉 **Voice Guideline Guides**: Dedicated play buttons next to selector dropdowns instantly vocalize welcoming guides in the native dialect.
*   🧠 **Hybrid Translation Dispatcher**:
    *   **Standard Mode (Free)**: Context-free instant translations using the MyMemory API.
    *   **Premium Mode (AI)**: Advanced context preservation, tone translation, and idiom resolution powered by Google's Gemini LLM.
*   💾 **Persistent Log & History Cache**: Local state management using browser `localStorage` to cache settings (autoplay preference, rates, keys, selected languages) and translation logs across reloads.
*   ⚡ **Zero-Dependency Server**: Single-file development Node.js server that handles high-fidelity asset loading and a custom proxy dispatcher to bypass local browser CORS rules for external speech synthesis.

---

## 🛠️ File Structure

The project has a clean, lightweight, zero-dependency directory structure:
```bash
AI_Translator/
├── index.html        # Main semantic structural layout & DOM nodes
├── style.css         # Custom layout tokens, theme system, and animations
├── app.js            # Voice listeners, Web Speech API controllers, and state dispatcher
├── server.js         # Lightweight local dev server & audio proxy helper
└── README.md         # Full project documentation (this file)
```

---

## 💻 Quick Start & Local Run

### Prerequisites
*   [Node.js](https://nodejs.org/) installed on your machine.

### Installation
1.  Clone this repository or download the source files to a folder of your choice:
    ```bash
    git clone https://github.com/YOUR_USERNAME/AI_Translator.git
    cd AI_Translator
    ```
2.  Start the zero-dependency local server:
    ```bash
    node server.js
    ```
3.  Open your browser and navigate to:
    ```
    http://localhost:3000
    ```
    *(Note: If you want to test speech recognition on your mobile phone, open the network URL displayed in your terminal, e.g., `http://192.168.x.x:3000`, making sure your computer and mobile phone are on the same Wi-Fi network).*

---

## 📤 Pushing to GitHub

To push your local translator files to your GitHub account:

1.  **Initialize Git**:
    ```bash
    git init
    ```
2.  **Add Files**:
    ```bash
    git add .
    ```
3.  **Commit Changes**:
    ```bash
    git commit -m "feat: implement high-fidelity SmartTone AI Voice Translator"
    ```
4.  **Create a New Repository on GitHub**:
    *   Go to [GitHub](https://github.com/) and create a new repository named `AI_Translator` (do not initialize with a README, `.gitignore`, or License).
5.  **Link Local Repository to GitHub**:
    ```bash
    git remote add origin https://github.com/YOUR_USERNAME/AI_Translator.git
    git branch -M main
    ```
6.  **Push Code**:
    ```bash
    git push -u origin main
    ```

---

## 🔒 Security Note
Your **Gemini API Key** is stored exclusively in your local web browser's secure cache (`localStorage`) and is sent directly to Google's official endpoints. It is never transmitted to any third-party databases.

---

## 📜 License
This project is open-source and available under the [MIT License](LICENSE).
