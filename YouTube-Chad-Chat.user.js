// ==UserScript==
// @name            YouTube Chad Chat
// @namespace       https://github.com/x0fux/youtube-chad-chat
// @version         1.6.0
// @author          0fux
// @description     Enhance YouTube live chats like a Chad.
// @encoding        utf-8
// @homepage        https://github.com/x0fux/youtube-chad-chat
// @icon            https://github.com/x0fux/youtube-chad-chat/raw/main/icon.png
// @updateURL       https://github.com/x0fux/youtube-chad-chat/raw/main/YouTube-Chad-Chat.user.js
// @downloadURL     https://github.com/x0fux/youtube-chad-chat/raw/main/YouTube-Chad-Chat.user.js
// @supportURL      https://github.com/x0fux/youtube-chad-chat/issues
// @match           *://*.youtube.com/live_chat*
// @compatible      chrome
// @compatible      edge
// @compatible      firefox
// @compatible      opera
// @compatible      safari
// @run-at          document-end
// @grant           none
// ==/UserScript==

(function () {
  "use strict";

  // ====================================================================
  // 1. SETUP
  // ====================================================================

  if (window.trustedTypes && window.trustedTypes.createPolicy) {
    try {
      window.trustedTypes.createPolicy("default", {
        createHTML: (string) => string,
        createScriptURL: (string) => string,
        createScript: (string) => string,
      });
    } catch (e) {
      // The page already has a default policy (or forbids another): carry
      // on, so the script still starts.
      console.warn("YTCC: could not create the default Trusted Types policy; continuing without it.", e);
    }
  }

  const YTCC_VERSION = "1.6.0";

  // ====================================================================
  // 2. STYLESHEET
  // ====================================================================

  // ===== Stylesheet ========================================

  const YTCC_STYLESHEET = `
  :root {
    /* Dialog colors follow YouTube's own theme variables; the literal
       values are only fallbacks (light by default, dark under html[dark]). */
    --ytcc-text: var(--yt-spec-text-primary, #0f0f0f);
    --ytcc-text-secondary: var(--yt-spec-text-secondary, #606060);
    --ytcc-border: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1));
    --ytcc-input-bg: var(--yt-spec-base-background, #ffffff);
    --ytcc-stripe: rgba(128, 128, 128, 0.08);
  }

  html[dark] {
    --ytcc-text: var(--yt-spec-text-primary, #ffffff);
    --ytcc-text-secondary: var(--yt-spec-text-secondary, #aaaaaa);
    --ytcc-border: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1));
    --ytcc-input-bg: var(--yt-spec-base-background, #121212);
  }

  /* The "Alternate rows" setting toggles .ytcc-alt-rows on <html>. :where()
     keeps these rules at the specificity they'd have without the setting. */
  :where(.ytcc-alt-rows) yt-live-chat-text-message-renderer {
    border-bottom: 1px solid #60606040;
  }

  yt-live-chat-text-message-renderer #author-name {
    cursor: pointer;
  }

  yt-live-chat-text-message-renderer yt-img-shadow {
    cursor: pointer;
  }

  :where(.ytcc-alt-rows) .ytcc-alt {
    background-color: #80808020;
  }

  /* Mentions are wrapped in YouTube's own "mention" class (see
     ytcc_wrapMatchesInElement below), so they inherit YouTube's native
     mention styling automatically - no ytcc-specific rule needed here. */

  /* ----- Header settings button ----- */
  .ytcc-header-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    padding: 8px;
    margin: 0;
    border: none;
    background: transparent;
    color: var(--yt-spec-icon-inactive, currentColor);
    cursor: pointer;
    border-radius: 50%;
    box-sizing: border-box;
    vertical-align: middle;
  }

  .ytcc-header-icon-button:hover {
    background-color: rgba(255, 255, 255, 0.1);
  }

  .ytcc-header-icon-button svg {
    width: 24px;
    height: 24px;
  }

  /* ----- "Loaded" message (opens Settings) ----- */
  #ytcc-loaded-message {
    cursor: pointer;
  }

  /* ----- Author context menu ----- */
  .ytcc-context-menu {
    position: fixed;
    z-index: 99999;
    min-width: 190px;
    background: var(--yt-live-chat-background-color, #212121);
    color: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 10px 0 rgba(0,0,0,0.5);
    overflow: hidden;
    font-family: "Roboto", "Arial", sans-serif;
  }

  .ytcc-context-menu-header {
    padding: 10px 16px;
    font-weight: 500;
    font-size: 13px;
    color: #aaaaaa;
    border-bottom: 1px solid #3f3f3f;
    pointer-events: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 260px;
  }

  .ytcc-context-menu-item {
    cursor: pointer;
    font-size: 14px;
    white-space: nowrap;
  }

  /* Small raised count pill after a menu label (e.g. History entries). */
  .ytcc-menu-badge {
    position: relative;
    top: -0.45em;
    margin-left: 6px;
    padding: 0 6px;
    font-size: 0.7em;
    line-height: 1.6;
    border-radius: 999px;
    background: rgba(128, 128, 128, 0.25);
    opacity: 0.8;
  }

  .ytcc-context-menu-item[disabled] {
    opacity: 0.5;
    cursor: default;
  }

  /* ----- Dialogs (Stylize / History / Settings) ----- */
  .ytcc-dialog-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.5);
    z-index: 100000;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .ytcc-dialog {
    background: var(--yt-live-chat-background-color, #212121);
    color: var(--ytcc-text);
    border-radius: 12px;
    min-width: 280px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.6);
    font-family: "Roboto", "Arial", sans-serif;
    overflow: hidden;
  }

  .ytcc-dialog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--ytcc-border);
    gap: 12px;
  }

  .ytcc-dialog-title {
    font-size: 15px;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 220px;
  }

  .ytcc-dialog-version {
    font-size: 0.7em;
    font-weight: 400;
    color: var(--ytcc-text-secondary);
    margin-left: 6px;
    -webkit-user-select: none;
    user-select: none;
  }

  .ytcc-dialog-close, .ytcc-stylize-clear {
    background: none;
    border: none;
    color: var(--ytcc-text-secondary);
    font-size: 14px;
    cursor: pointer;
    line-height: 1;
    padding: 4px;
    flex: 0 0 auto;
  }

  .ytcc-dialog-close {
    font-size: 16px;
  }

  .ytcc-dialog-close:hover, .ytcc-stylize-clear:hover {
    color: var(--ytcc-text);
  }

  .ytcc-dialog-body {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .ytcc-dialog-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 12px 16px;
    border-top: 1px solid var(--ytcc-border);
    gap: 12px;
  }

  /* The dialogs' buttons; in a row of them, each takes an equal share. */
  .ytcc-dialog-btn {
    background: var(--ytcc-input-bg);
    color: var(--ytcc-text);
    border: 1px solid var(--ytcc-border);
    border-radius: 4px;
    padding: 6px 12px;
    font-size: 12px;
    font-family: inherit;
    white-space: nowrap;
    cursor: pointer;
  }

  .ytcc-dialog-btn:hover {
    border-color: #909090;
  }

  /* As wide as it was with YouTube's buttons, so labels fit on one line. */
  .ytcc-settings-dialog {
    width: 400px;
    max-width: calc(100vw - 16px);
  }

  .ytcc-settings-actions, .ytcc-class-styles {
    display: flex;
    gap: 6px;
  }

  .ytcc-settings-actions .ytcc-dialog-btn, .ytcc-class-style-btn {
    flex: 1 1 0;
    padding: 6px 4px;
  }

  .ytcc-setting-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    cursor: pointer;
  }

  .ytcc-setting-row input[type="checkbox"] {
    width: 16px;
    height: 16px;
    cursor: pointer;
  }

  .ytcc-setting-row-disabled,
  .ytcc-setting-row-disabled input[type="checkbox"] {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .ytcc-setting-range {
    width: 80px;
    margin: 0 0 0 auto;
    cursor: pointer;
  }

  .ytcc-setting-range-value {
    min-width: 16px;
    text-align: right;
    color: var(--ytcc-text-secondary);
  }

  .ytcc-setting-row-text {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    cursor: default;
  }

  .ytcc-setting-text {
    background: var(--ytcc-input-bg);
    color: var(--ytcc-text);
    border: 1px solid var(--ytcc-border);
    border-radius: 4px;
    padding: 6px 8px;
    font-size: 13px;
    font-family: inherit;
    width: 100%;
    box-sizing: border-box;
  }

  .ytcc-setting-text:focus {
    outline: none;
    border-color: #909090;
  }

  /* ----- Stylize dialog ----- */
  /* Its body scrolls when the chat window is too short for both sections. */
  .ytcc-stylize-dialog {
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 16px);
  }

  .ytcc-stylize-dialog .ytcc-dialog-body {
    overflow-y: auto;
  }

  .ytcc-stylize-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .ytcc-stylize-section + .ytcc-stylize-section {
    border-top: 1px solid var(--ytcc-border);
    padding-top: 14px;
  }

  .ytcc-stylize-heading {
    font-size: 13px;
    font-weight: 500;
    color: var(--ytcc-text-secondary);
  }

  .ytcc-stylize-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    gap: 12px;
  }

  .ytcc-stylize-row[hidden] {
    display: none;
  }

  .ytcc-stylize-row-controls {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .ytcc-stylize-row input[type="color"] {
    width: 32px;
    height: 28px;
    border: none;
    background: none;
    cursor: pointer;
    padding: 0;
    flex: 0 0 auto;
  }

  .ytcc-stylize-row input[type="range"] {
    width: 70px;
    cursor: pointer;
  }

  .ytcc-stylize-size-value {
    min-width: 36px;
    text-align: right;
    color: var(--ytcc-text-secondary);
  }

  .ytcc-stylize-toggle {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--ytcc-border);
    border-radius: 4px;
    background: none;
    color: var(--ytcc-text);
    font-family: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .ytcc-stylize-toggle[aria-pressed="true"] {
    background: var(--ytcc-text);
    color: var(--ytcc-input-bg);
  }

  .ytcc-font-combo {
    position: relative;
  }

  .ytcc-font-combo .ytcc-setting-text {
    width: 150px;
  }

  .ytcc-font-options {
    position: absolute;
    top: calc(100% + 2px);
    left: 0;
    right: 0;
    z-index: 1;
    max-height: 150px;
    overflow-y: auto;
    background: var(--yt-live-chat-background-color, #212121);
    border: 1px solid var(--ytcc-border);
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  }

  .ytcc-font-option {
    padding: 6px 10px;
    font-size: 14px;
    white-space: nowrap;
    cursor: pointer;
  }

  .ytcc-font-option:hover {
    background: rgba(128, 128, 128, 0.2);
  }

  .ytcc-effect-button {
    width: 150px;
    text-align: left;
    cursor: pointer;
  }

  .ytcc-effect-options {
    max-height: 200px;
  }

  .ytcc-effect-option {
    display: block;
    width: 100%;
    border: none;
    background: none;
    color: var(--ytcc-text);
    font-family: inherit;
    font-weight: 500;
    text-align: left;
  }

  .ytcc-effect-option[aria-selected="true"] {
    background: rgba(128, 128, 128, 0.3);
  }

  /* ----- Author effects ----- */
  /* Adapted for chat-sized text from CSS Text Effects by Colorion (MIT),
     https://github.com/ckissi/colorion-text-effects

     One block per entry of YTCC_AUTHOR_EFFECTS, painted with --ytcc-ink-1
     to --ytcc-ink-3. An effect plays --ytcc-plays rounds of --ytcc-cycle
     each, then rests on the look of its own rule, so keyframes start and end
     there. Each effect needs its own keyframes: switching between two that
     shared them wouldn't start the animation again. Text is colored
     with -webkit-text-fill-color: "color" also colors the verified badge
     inside the name, and has to be !important to beat YouTube's colors for
     owners, moderators and members, which would stop it from animating. */
  [data-ytcc-effect] {
    display: inline-block;
    color: var(--ytcc-ink-1, var(--ytcc-text)) !important;
    background-color: transparent !important;
    -webkit-text-fill-color: var(--ytcc-ink-1, var(--ytcc-text));
  }

  [data-ytcc-effect].owner {
    padding-left: 0 !important;
    padding-right: 0 !important;
  }

  yt-live-chat-text-message-renderer:hover [data-ytcc-effect],
  .ytcc-effect-option [data-ytcc-effect] {
    animation-iteration-count: infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    [data-ytcc-effect] {
      animation: none !important;
    }
  }

  /* Gradient effects: the background shows through the letters. Large text is
     taller than its line, so the padding makes the background cover tails and
     underlines too, and the margin takes that height back. */
  [data-ytcc-effect="aurora"],
  [data-ytcc-effect="iridescent"],
  [data-ytcc-effect="rainbow"],
  [data-ytcc-effect="foil"],
  [data-ytcc-effect="starlight"],
  [data-ytcc-effect="shimmer"],
  [data-ytcc-effect="lava"] {
    margin: -0.35em 0;
    padding-top: 0.35em !important;
    padding-bottom: 0.35em !important;
    background-size: 200% 100%;
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  /* Aurora */
  [data-ytcc-effect="aurora"] {
    background-image: linear-gradient(90deg, var(--ytcc-ink-1), var(--ytcc-ink-2), var(--ytcc-ink-3), var(--ytcc-ink-2), var(--ytcc-ink-1));
    animation: ytcc-effect-aurora var(--ytcc-cycle) linear var(--ytcc-plays, 1);
  }

  /* Moves a 200% wide background by exactly one repeat. */
  @keyframes ytcc-effect-aurora {
    from { background-position: 200% 0; }
    to { background-position: 0% 0; }
  }

  /* Iridescent */
  [data-ytcc-effect="iridescent"] {
    background-image: linear-gradient(90deg, var(--ytcc-ink-1), var(--ytcc-ink-2), var(--ytcc-ink-3), var(--ytcc-ink-2), var(--ytcc-ink-1));
    animation: ytcc-effect-iridescent var(--ytcc-cycle) linear var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-iridescent {
    from { background-position: 200% 0; filter: hue-rotate(0deg); }
    to { background-position: 0% 0; filter: hue-rotate(360deg); }
  }

  /* Rainbow */
  [data-ytcc-effect="rainbow"] {
    background-image: repeating-linear-gradient(90deg, #ff3b3b 0%, #ff9416 8%, #dcb800 16%, #2fbf4a 25%, #1fa5ff 33%, #8a5cff 42%, #ff3b3b 50%);
    animation: ytcc-effect-rainbow var(--ytcc-cycle) linear var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-rainbow {
    from { background-position: 100% 0; }
    to { background-position: 0% 0; }
  }

  /* Foil */
  [data-ytcc-effect="foil"] {
    background-image: linear-gradient(90deg, var(--ytcc-ink-3) 0%, var(--ytcc-ink-1) 10%, var(--ytcc-ink-2) 16%, var(--ytcc-ink-1) 23%, var(--ytcc-ink-3) 33%, var(--ytcc-ink-1) 42%, var(--ytcc-ink-1) 58%, var(--ytcc-ink-2) 68%, var(--ytcc-ink-1) 76%, var(--ytcc-ink-3) 100%);
    animation: ytcc-effect-foil var(--ytcc-cycle) ease-in-out var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-foil {
    from { background-position: 200% 0; }
    to { background-position: 0% 0; }
  }

  /* Starlight */
  [data-ytcc-effect="starlight"] {
    background-image: linear-gradient(90deg, var(--ytcc-ink-1), var(--ytcc-ink-2) 50%, var(--ytcc-ink-1));
    filter: drop-shadow(0 0 2px color-mix(in srgb, var(--ytcc-ink-2) 45%, transparent));
    animation: ytcc-effect-starlight var(--ytcc-cycle) linear var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-starlight {
    from { background-position: 200% 0; }
    50% { filter: drop-shadow(0 0 4px var(--ytcc-ink-2)); }
    to { background-position: 0% 0; }
  }

  /* Shimmer */
  [data-ytcc-effect="shimmer"] {
    --ytcc-dim: color-mix(in srgb, var(--ytcc-ink-1) 60%, transparent);
    background-image: linear-gradient(90deg, var(--ytcc-dim) 38%, var(--ytcc-ink-2) 50%, var(--ytcc-dim) 62%);
    background-size: 300% 100%;
    animation: ytcc-effect-shimmer var(--ytcc-cycle) linear var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-shimmer {
    from { background-position: 150% 0; }
    to { background-position: 0% 0; }
  }

  /* Lava: two layers of blobs, each moved by whole tiles. */
  [data-ytcc-effect="lava"] {
    background-image:
      radial-gradient(circle at 50% 50%, var(--ytcc-ink-1) 7px, transparent 8px),
      radial-gradient(circle at 50% 50%, var(--ytcc-ink-2) 10px, transparent 11px),
      linear-gradient(var(--ytcc-ink-3), var(--ytcc-ink-3));
    background-size: 41px 22px, 58px 28px, auto;
    animation: ytcc-effect-lava var(--ytcc-cycle) linear var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-lava {
    from { background-position: 0 0, 0 0, 0 0; }
    to { background-position: 41px -22px, -58px 28px, 0 0; }
  }

  /* Ember */
  [data-ytcc-effect="ember"] {
    text-shadow: 0 -1px 2px var(--ytcc-ink-2), 0 -2px 5px var(--ytcc-ink-3);
    animation: ytcc-effect-ember var(--ytcc-cycle) ease-in-out var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-ember {
    25% { text-shadow: 0 -1px 3px var(--ytcc-ink-2), 0 -4px 6px var(--ytcc-ink-3); }
    45% { text-shadow: 0 0 2px var(--ytcc-ink-2), 0 -1px 4px var(--ytcc-ink-3); }
    75% { text-shadow: 0 -2px 3px var(--ytcc-ink-2), 0 -5px 6px var(--ytcc-ink-3); }
  }

  /* Glitch */
  [data-ytcc-effect="glitch"] {
    --ytcc-split-a: color-mix(in srgb, var(--ytcc-ink-2) 60%, transparent);
    --ytcc-split-b: color-mix(in srgb, var(--ytcc-ink-3) 60%, transparent);
    text-shadow: -1px 0 var(--ytcc-split-a), 1px 0 var(--ytcc-split-b);
    animation: ytcc-effect-glitch var(--ytcc-cycle) steps(1) var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-glitch {
    0%, 21%, 60%, 100% { text-shadow: -1px 0 var(--ytcc-split-a), 1px 0 var(--ytcc-split-b); transform: none; }
    12% { text-shadow: -3px -1px var(--ytcc-ink-2), 2px 1px var(--ytcc-ink-3); transform: none; }
    15% { text-shadow: 2px 1px var(--ytcc-ink-2), -3px -1px var(--ytcc-ink-3); transform: translateX(1px); }
    18% { text-shadow: -2px 1px var(--ytcc-ink-2), 3px 0 var(--ytcc-ink-3); transform: none; }
    50% { text-shadow: 3px 0 var(--ytcc-ink-2), -2px 1px var(--ytcc-ink-3); transform: translateX(-1px); }
    55% { text-shadow: -2px -1px var(--ytcc-ink-2), 2px 1px var(--ytcc-ink-3); transform: none; }
  }

  /* Prism */
  [data-ytcc-effect="prism"] {
    text-shadow: -1px 0 var(--ytcc-ink-2), 1px 0 var(--ytcc-ink-3);
    animation: ytcc-effect-prism var(--ytcc-cycle) ease-in-out var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-prism {
    50% { text-shadow: -3px -1px var(--ytcc-ink-2), 3px 1px var(--ytcc-ink-3); }
  }

  /* Jitter */
  [data-ytcc-effect="jitter"] {
    animation: ytcc-effect-jitter var(--ytcc-cycle) steps(1) var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-jitter {
    0%, 15%, 55%, 100% { transform: none; }
    8% { transform: skewX(-12deg) translateX(-1px); }
    10% { transform: skewX(9deg) translateX(2px); }
    12% { transform: translateY(-1px); }
    46% { transform: skewX(8deg); }
    48% { transform: skewX(-6deg) translateY(1px); }
    50% { transform: translateX(1px); }
  }

  /* Electric */
  [data-ytcc-effect="electric"] {
    text-shadow: 0 0 3px color-mix(in srgb, var(--ytcc-ink-3) 50%, transparent);
    animation: ytcc-effect-electric var(--ytcc-cycle) steps(1) var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-electric {
    0%, 13%, 52%, 64%, 100% { text-shadow: 0 0 3px color-mix(in srgb, var(--ytcc-ink-3) 50%, transparent); -webkit-text-fill-color: var(--ytcc-ink-1); transform: none; }
    7% { text-shadow: 0 0 3px var(--ytcc-ink-3), 0 0 6px var(--ytcc-ink-3); -webkit-text-fill-color: var(--ytcc-ink-2); transform: translate(1px, -1px) skewX(-8deg); }
    10% { text-shadow: 0 0 6px var(--ytcc-ink-3); -webkit-text-fill-color: var(--ytcc-ink-3); transform: translate(-1px, 0) skewX(6deg); }
    49% { text-shadow: 0 0 5px var(--ytcc-ink-2); -webkit-text-fill-color: var(--ytcc-ink-3); transform: none; }
    60% { text-shadow: 0 0 3px var(--ytcc-ink-2), 0 0 6px var(--ytcc-ink-3); -webkit-text-fill-color: var(--ytcc-ink-2); transform: skewX(4deg); }
  }

  /* Paper */
  [data-ytcc-effect="paper"] {
    text-shadow: 1px 1px var(--ytcc-ink-3), 2px 2px var(--ytcc-ink-2);
    transform: rotate(-1.5deg);
    animation: ytcc-effect-paper var(--ytcc-cycle) ease-in-out var(--ytcc-plays, 1);
  }

  @keyframes ytcc-effect-paper {
    50% { transform: translateY(-1px) rotate(1.5deg); }
  }

  .ytcc-emoji-image {
    display: block;
    width: 100%;
    height: 100%;
  }

  /* Shown in place of an emoji image that can't be loaded. */
  .ytcc-emoji-text {
    display: block;
    font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
    line-height: 1;
    text-align: center;
    white-space: nowrap;
  }

  .ytcc-emoji-button {
    width: 32px;
    height: 28px;
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--ytcc-border);
    border-radius: 4px;
    background: none;
    color: var(--ytcc-text);
    font-size: 16px;
    cursor: pointer;
  }

  .ytcc-emoji-button:empty {
    border-style: dashed;
  }

  .ytcc-emoji-button .ytcc-emoji-image {
    width: 18px;
    height: 18px;
  }

  /* Takes the dialog's width instead of adding to it. */
  .ytcc-emoji-panel {
    width: 0;
    min-width: 100%;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .ytcc-emoji-panel[hidden], .ytcc-emoji-status:empty {
    display: none;
  }

  .ytcc-emoji-status {
    font-size: 12px;
    color: var(--ytcc-text-secondary);
  }

  .ytcc-emoji-grid {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    max-height: 168px;
    overflow-y: auto;
    border: 1px solid var(--ytcc-border);
    border-radius: 6px;
  }

  .ytcc-emoji-grid:empty {
    display: none;
  }

  .ytcc-emoji-option {
    height: 32px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 4px;
    background: none;
    color: var(--ytcc-text);
    font-size: 20px;
    cursor: pointer;
  }

  .ytcc-emoji-option:hover, .ytcc-emoji-option:focus-visible {
    background: rgba(128, 128, 128, 0.3);
  }

  .ytcc-emoji-option .ytcc-emoji-image {
    width: 22px;
    height: 22px;
  }

  /* ----- Author chip ----- */
  /* Same size, gap and alignment as YouTube's own author badges. */
  .ytcc-author-chip {
    white-space: nowrap;
  }

  .ytcc-author-chip-icon {
    display: inline-block;
    width: 16px;
    height: 16px;
    margin-left: 2px;
    vertical-align: sub;
    font-size: 14px;
  }

  .ytcc-stylized {
    transition: background-color 0.2s ease;
  }

  /* ----- History dialog ----- */
  .ytcc-history-dialog {
    min-width: 320px;
  }

  .ytcc-history-table-wrap {
    max-height: 260px;
    overflow-y: auto;
    border: 1px solid var(--ytcc-border);
    border-radius: 6px;
  }

  .ytcc-history-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }

  .ytcc-history-table th, .ytcc-history-table td {
    text-align: left;
    padding: 6px 10px;
    white-space: nowrap;
  }

  .ytcc-history-table thead th {
    position: sticky;
    top: 0;
    background: var(--yt-live-chat-background-color, #212121);
    border-bottom: 1px solid var(--ytcc-border);
    font-weight: 500;
  }

  .ytcc-history-table tbody tr:nth-child(odd) {
    background: var(--ytcc-stripe);
  }

  .ytcc-history-empty {
    text-align: center;
    color: var(--ytcc-text-secondary);
    padding: 16px 10px;
    white-space: normal;
  }

  .ytcc-history-channel-link {
    color: inherit;
    text-decoration: none;
  }

  .ytcc-history-channel-link:hover {
    text-decoration: underline;
  }

  .ytcc-dialog-link {
    display: block;
    text-align: center;
    color: inherit;
    text-decoration: none;
    font-size: 12px;
    opacity: 0.7;
    flex: 1;
  }

  .ytcc-dialog-link:hover {
    text-decoration: underline;
    opacity: 1;
  }
  `;

  // ====================================================================
  // 3. STORAGE
  // Locks, then settings, author styles and history (each read-modify-write goes through its ytcc_mutate* helper).
  // ====================================================================

  // ===== Cross-Tab Write Safety (Web Locks API) ===============
  // localStorage has no atomic read-modify-write primitive, so two tabs
  // (e.g. the main chat and a popped-out chat window, both on the same
  // stream) can race: both read the same snapshot, both write, and
  // whichever writes second silently discards the other's update. The
  // Web Locks API provides a real mutex shared across all tabs of the
  // same origin, so every read-modify-write below is wrapped in a named
  // lock (one per storage key) rather than left as separate, racy
  // load()/save() calls.
  //
  // ytcc_withLock falls back to running unprotected if the API isn't
  // available (older engines); this keeps the script working, just
  // without the cross-tab guarantee, and warns once via the console.
  let ytcc_warnedNoLocks = false;

  function ytcc_withLock(name, fn) {
    if (window.navigator && navigator.locks && navigator.locks.request) {
      return navigator.locks.request(name, fn);
    }
    if (!ytcc_warnedNoLocks) {
      ytcc_warnedNoLocks = true;
      console.warn("YTCC: Web Locks API unavailable; localStorage writes are not protected against cross-tab races.");
    }
    return Promise.resolve().then(fn);
  }

  function ytcc_readJson(key, parseWarning) {
    try {
      return JSON.parse(localStorage.getItem(key)) || null;
    } catch (e) {
      console.warn(parseWarning, e);
      return null;
    }
  }

  function ytcc_writeJson(key, value, what) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn(`YTCC: failed to save ${what}.`, e);
    }
  }

  function ytcc_mutateStore(lockName, load, save, mutator) {
    return ytcc_withLock(lockName, async () => {
      const value = load();
      const result = mutator(value) ?? value;
      save(result);
      return result;
    });
  }

  function ytcc_mutateStylize(mutator) {
    return ytcc_mutateStore("ytcc-stylize", ytcc_loadStylize, ytcc_saveStylize, mutator);
  }

  function ytcc_mutateSettings(mutator) {
    return ytcc_mutateStore("ytcc-settings", ytcc_loadSettings, ytcc_saveSettings, mutator);
  }

  function ytcc_mutateHistory(mutator) {
    return ytcc_mutateStore("ytcc-history", ytcc_loadHistory, ytcc_saveHistory, mutator);
  }

  // ===== Settings Storage (localStorage) ====================
  const YTCC_SETTINGS_KEY = "ytcc_settings";

  const YTCC_DEFAULT_SETTINGS = {
    // The last version that didn't record one, so settings without a version
    // are from 1.3.0 or earlier. Never change this; saving and exporting
    // put in the current version.
    version: "1.3.0",
    autoLiveChat: true,
    alternateRows: true,
    clickToMention: true,
    spamSend: true,
    segmentedChats: true,
    maxAnimations: 20,
    trackHistory: false,
    notifyOnMention: false,
    mentionRegex: ""
  };

  function ytcc_loadSettings() {
    const stored = ytcc_readJson(YTCC_SETTINGS_KEY, "YTCC: failed to parse stored settings, using defaults.");
    return Object.assign({}, YTCC_DEFAULT_SETTINGS, stored);
  }

  function ytcc_saveSettings(settings) {
    ytcc_writeJson(YTCC_SETTINGS_KEY, { ...settings, version: YTCC_VERSION }, "settings");
  }

  // ===== Author Stylize Storage (localStorage) =============
  // Each author's entry can set any of its fields independently; they are
  // described on the YTCC_Stylize type.

  const YTCC_STYLIZE_KEY = "ytcc_author_stylize";

  const YTCC_LEGACY_STYLIZE_KEY = "ytcc_author_marks";

  function ytcc_loadStylize() {
    let key = YTCC_STYLIZE_KEY;
    try {
      if (localStorage.getItem(YTCC_STYLIZE_KEY) === null) key = YTCC_LEGACY_STYLIZE_KEY;
    } catch (e) { /* storage is blocked; ytcc_readJson warns about it */ }
    return ytcc_readJson(key, "YTCC: failed to parse stored author styles, resetting.") || {};
  }

  function ytcc_saveStylize(styles) {
    ytcc_writeJson(YTCC_STYLIZE_KEY, styles, "author styles");
  }

  // ===== History Storage (localStorage) ======================
  // Only active when the "Track history" setting is checked. Structure:
  //   { [authorKey]: { [channelHandle]: isoTimestampOfMostRecentAppearance } }
  // Each author/channel pair keeps a single entry that's overwritten with
  // the newest timestamp every time that author chats on that channel,
  // so a channel they haven't visited since keeps its own last-seen time.
  // Channels are only ever stored by @handle: while the handle isn't known
  // and can't be looked up, nothing is recorded.

  const YTCC_HISTORY_KEY = "ytcc_history";

  function ytcc_loadHistory() {
    return ytcc_readJson(YTCC_HISTORY_KEY, "YTCC: failed to parse stored history, resetting.") || {};
  }

  function ytcc_saveHistory(history) {
    ytcc_writeJson(YTCC_HISTORY_KEY, history, "history");
  }

  const YTCC_HISTORY_FLUSH_MS = 2000;

  let ytcc_pendingHistory = new Map();

  let ytcc_historyFlushTimer = null;

  function ytcc_recordHistory(authorKey) {
    if (!ytcc_loadSettings().trackHistory) return;

    ytcc_pendingHistory.set(authorKey, new Date().toISOString());
    if (ytcc_historyFlushTimer === null) {
      ytcc_historyFlushTimer = setTimeout(ytcc_flushHistory, YTCC_HISTORY_FLUSH_MS);
    }
  }

  function ytcc_addPendingHistory(history, pending, channelHandle) {
    pending.forEach((iso, authorKey) => {
      const entry = history[authorKey] || {};
      entry[channelHandle] = iso;
      history[authorKey] = entry;
    });
  }

  async function ytcc_flushHistory() {
    if (ytcc_historyFlushTimer !== null) {
      clearTimeout(ytcc_historyFlushTimer);
      ytcc_historyFlushTimer = null;
    }
    if (ytcc_pendingHistory.size === 0) return;

    let handle = ytcc_getCurrentChannelHandle();
    if (!handle) {
      const channelInfo = ytcc_getCurrentChannelInfo();
      if (channelInfo) {
        await ytcc_lookUpChannelHandle(channelInfo.id);
        // Read again: a better source may have turned up during the lookup.
        handle = ytcc_getCurrentChannelHandle();
      }
    }

    const batch = ytcc_pendingHistory;
    ytcc_pendingHistory = new Map();
    if (!handle || batch.size === 0) return;

    try {
      await ytcc_mutateHistory((history) => {
        ytcc_addPendingHistory(history, batch, handle);
      });
    } catch (e) {
      console.warn("YTCC: failed to record history.", e);
    }
  }

  function ytcc_loadHistoryWithPending() {
    const history = ytcc_loadHistory();
    if (ytcc_pendingHistory.size > 0) {
      const handle = ytcc_getCurrentChannelHandle();
      if (handle) ytcc_addPendingHistory(history, ytcc_pendingHistory, handle);
    }
    return history;
  }

  function ytcc_clearHistoryForKey(key) {
    ytcc_pendingHistory.delete(key);
    return ytcc_mutateHistory((history) => {
      delete history[key];
    });
  }

  function ytcc_clearAllHistory() {
    ytcc_pendingHistory.clear();
    return ytcc_mutateHistory(() => ({}));
  }

  // ====================================================================
  // 4. HELPERS
  // ====================================================================

  // ----- #RRGGBBAA helpers (native <input type="color"> has no alpha) -----

  function ytcc_splitHex8(hex8, fallbackColor, fallbackAlpha) {
    const clean = (hex8 || "").replace("#", "");
    if (clean.length >= 6) {
      const color = `#${clean.slice(0, 6)}`;
      const alpha = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) : 255;
      return { color, alpha: Number.isNaN(alpha) ? 255 : alpha };
    }
    return { color: fallbackColor || "#000000", alpha: fallbackAlpha != null ? fallbackAlpha : 255 };
  }

  function ytcc_combineHex8(colorHex, alpha) {
    const clean = (colorHex || "#000000").replace("#", "");
    const aHex = Math.max(0, Math.min(255, Number(alpha) || 0)).toString(16).padStart(2, "0");
    return `#${clean}${aHex}`;
  }

  function ytcc_escapeHtml(str) {
    const div = document.createElement("div");
    div.innerText = str;
    return div.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  const YTCC_WAIT_MS = 15000;

  function ytcc_whenAvailable(attempt) {
    if (attempt()) return;
    const watcher = new MutationObserver(() => {
      if (attempt()) watcher.disconnect();
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => watcher.disconnect(), YTCC_WAIT_MS);
  }

  function ytcc_downloadJson(data, prefix) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${prefix}-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function ytcc_pickJsonFile(label, onParsed) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.style.display = "none";

    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      input.remove();
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        let parsed;
        try {
          parsed = JSON.parse(reader.result);
        } catch (e) {
          console.warn(`YTCC: failed to import ${label} file.`, e);
          return;
        }
        onParsed(parsed);
      };
      reader.readAsText(file);
    });

    document.body.appendChild(input);
    input.click();
  }

  // ====================================================================
  // 5. IDENTITY
  // Who an author is, who the viewer is, and which channel is streaming.
  // ====================================================================

  // ===== Author Identity =====================================
  function ytcc_getAuthorChannelInfo(node) {
    const linkSelectors = [
      'a[href*="/channel/"]',
      'a[href*="/@"]',
      "#author-photo a",
      "yt-live-chat-author-chip a"
    ];

    for (const sel of linkSelectors) {
      // A link typed into the message text is not the author's own.
      const a = Array.from(node.querySelectorAll(sel)).find((link) => !link.closest("#message"));
      if (a && a.href) {
        const handleMatch = a.href.match(/\/(@[\w.-]+)/);
        if (handleMatch) {
          return { handle: handleMatch[1], channelId: null, url: `https://www.youtube.com/${handleMatch[1]}` };
        }
        const channelMatch = a.href.match(/\/channel\/(UC[\w-]+)/);
        if (channelMatch) {
          return { handle: null, channelId: channelMatch[1], url: `https://www.youtube.com/channel/${channelMatch[1]}` };
        }
      }
    }

    // Fall back to the Polymer data model backing the element, if exposed.
    const dataSource = node.data || (node.__data && node.__data.item) || null;
    if (dataSource && dataSource.authorExternalChannelId) {
      const channelId = dataSource.authorExternalChannelId;
      return { handle: null, channelId, url: `https://www.youtube.com/channel/${channelId}` };
    }

    console.debug("YTCC: could not resolve a channel link for this message; inspect this node to help refine selectors.", node);
    return null;
  }

  function ytcc_getAuthorKey(authorName, channelInfo) {
    if (channelInfo) {
      return channelInfo.channelId ? `id:${channelInfo.channelId}` : `handle:${channelInfo.handle}`;
    }
    // Name-based fallback: not guaranteed unique, but keeps the feature
    // working even when a channel link can't be found.
    return `name:${(authorName || "").trim().toLowerCase()}`;
  }

  // ===== Author Classes ======================================
  const YTCC_AUTHOR_CLASSES = [
    { key: "chatter", label: "Chatter", title: "all chatters" },
    { key: "member", label: "Member", title: "all members" },
    { key: "verified", label: "Verified", title: "all verified" },
    { key: "moderator", label: "Mod", title: "all mods" },
    { key: "owner", label: "Owner", title: "the owner" }
  ];

  const YTCC_CLASS_KEY_PREFIX = "class:";

  function ytcc_getAuthorClasses(node) {
    const found = new Set(["chatter", node.getAttribute("author-type")]);
    const nameEl = node.querySelector("#author-name");
    if (nameEl) nameEl.classList.forEach((name) => found.add(name));
    node.querySelectorAll("yt-live-chat-author-badge-renderer[type]").forEach((badge) => {
      if (!badge.closest("#message")) found.add(badge.getAttribute("type"));
    });
    return YTCC_AUTHOR_CLASSES.map(({ key }) => key).filter((key) => found.has(key));
  }

  // ===== Current User Identity =================================
  let ytcc_currentUserHandle = null;

  function ytcc_resolveCurrentUserHandle() {
    if (ytcc_currentUserHandle) return ytcc_currentUserHandle;
    const el = document.querySelector("tp-yt-iron-pages#panel-pages span#author-name");
    const text = el ? (el.innerText || el.textContent || "").trim() : "";
    if (text) ytcc_currentUserHandle = text;
    return ytcc_currentUserHandle;
  }

  function ytcc_normalizeHandle(text) {
    return (text || "").trim().replace(/^@/, "").toLowerCase();
  }

  // ----- Current (broadcasting) channel, for History -----
  // The live_chat page doesn't show the streaming channel's name in one
  // guaranteed place, so several sources are tried, in order of how
  // trustworthy they are. The first two are "confirmed": once either one
  // succeeds, the result is locked in for the rest of the session. A
  // result from 3 or 4 is a guess: it's cached to avoid re-scanning the
  // DOM on every single chat message, but a confirmed source showing up
  // later replaces it. A source only counts if it gives an @handle or a
  // channel ID; with neither, nothing is cached, so detection keeps
  // retrying until one appears. An ID without a handle is looked up on
  // YouTube (see ytcc_lookUpChannelHandle).
  //
  //   1) The "Show your support for @Handle" aria-label on the Super
  //      Thanks / heart button in the message input bar - confirmed
  //      working by testing against a real monetized channel's chat.
  //      Only present on monetized channels.
  //   2) The broadcasting channel's own messages in chat: any message
  //      whose #author-name carries YouTube's "owner" class is the
  //      streamer, and we already resolve a real channel handle/ID for
  //      every message via ytcc_getAuthorChannelInfo() - so once the
  //      broadcaster has said anything at all, that resolution is reused
  //      here directly instead of re-parsing the page (see
  //      ytcc_confirmCurrentChannel, called from ytcc_processNode).
  //   3) window.ytInitialData participants list: the entry whose
  //      authorBadges include a tooltip of "Owner" (falling back to
  //      participants[0] when the list is a single item). Found under
  //      either contents.liveChatRenderer or
  //      continuationContents.liveChatContinuation.
  //   4) schema.org meta tags / an inline ytInitialData "channelName"
  //      field, if present - unverified against a live page, kept as a
  //      lower-confidence fallback for non-monetized channels.

  let ytcc_currentChannelInfo = null;

  const YTCC_CONFIRMED_SOURCES = ["support-button", "owner-message"];

  const YTCC_SUPPORT_RECHECK_MS = 5000;

  let ytcc_lastSupportCheck = 0;

  function ytcc_isChannelConfirmed() {
    return !!ytcc_currentChannelInfo && YTCC_CONFIRMED_SOURCES.includes(ytcc_currentChannelInfo.source);
  }

  function ytcc_confirmCurrentChannel(info, authorName) {
    if (ytcc_isChannelConfirmed() || !info || !(info.handle || info.channelId)) return;
    const guess = ytcc_currentChannelInfo;
    const handle = info.handle || ytcc_asHandle(authorName);
    const guessIsRight = guess && (
        (info.channelId && guess.id === info.channelId) ||
        (handle && guess.handle && ytcc_normalizeHandle(handle) === ytcc_normalizeHandle(guess.handle))
    );
    ytcc_currentChannelInfo = {
      handle: (guessIsRight && guess.handle) || handle,
      id: info.channelId || null,
      source: "owner-message"
    };
  }

  function ytcc_recheckSupportButton() {
    const now = Date.now();
    if (now - ytcc_lastSupportCheck < YTCC_SUPPORT_RECHECK_MS) return;
    ytcc_lastSupportCheck = now;
    ytcc_currentChannelInfo = ytcc_detectChannelFromSupportButton() || ytcc_currentChannelInfo;
  }

  function ytcc_decodeJsonString(raw) {
    try {
      return JSON.parse(`"${raw}"`);
    } catch (e) {
      return raw;
    }
  }

  function ytcc_detectChannelFromSupportButton() {
    const button = document.querySelector('button[aria-label*="Show your support for"]');
    if (!button) return null;
    const label = button.getAttribute("aria-label") || "";
    const match = label.match(/Show your support for (@\S+)/i);
    return match ? { handle: match[1], id: null, source: "support-button" } : null;
  }

  function ytcc_asHandle(text) {
    const trimmed = (text || "").trim();
    return /^@[^\s/]+$/.test(trimmed) ? trimmed : null;
  }

  function ytcc_makeCurrentChannel(name, channelId, source) {
    const handle = ytcc_asHandle(name);
    return handle || channelId ? { handle, id: channelId, source } : null;
  }

  function ytcc_detectChannelFromMetaTags() {
    // <link> elements have no .content property, only the attribute.
    const nameLink = document.querySelector('link[itemprop="name"]');
    const name = nameLink && nameLink.getAttribute("content");
    const channelIdMeta = document.querySelector('meta[itemprop="channelId"]');
    const channelId = (channelIdMeta && channelIdMeta.content) || null;
    return ytcc_makeCurrentChannel(name, channelId, "meta-tag");
  }

  function ytcc_detectChannelFromInlineData() {
    const scripts = document.querySelectorAll("script");
    for (const script of scripts) {
      const text = script.textContent;
      if (!text || !text.includes("channelName")) continue;
      const match = text.match(/"channelName":"((?:[^"\\]|\\.)*)"/);
      if (match) return ytcc_makeCurrentChannel(ytcc_decodeJsonString(match[1]), null, "inline-data");
    }
    return null;
  }

  function ytcc_participantHasOwnerBadge(participant) {
    const badges = participant &&
        participant.liveChatParticipantRenderer &&
        participant.liveChatParticipantRenderer.authorBadges;
    if (!Array.isArray(badges)) return false;
    return badges.some((badge) => {
      const tooltip = badge &&
          badge.liveChatAuthorBadgeRenderer &&
          badge.liveChatAuthorBadgeRenderer.tooltip;
      return tooltip === "Owner";
    });
  }

  function ytcc_channelInfoFromParticipant(participant) {
    const renderer = participant && participant.liveChatParticipantRenderer;
    if (!renderer) return null;
    const name = (renderer.authorName && renderer.authorName.simpleText) || null;
    const channelId = renderer.authorExternalChannelId || null;
    return ytcc_makeCurrentChannel(name, channelId, "yt-initial-data");
  }

  function ytcc_detectChannelFromInitialData() {
    const data = window.ytInitialData;
    if (!data || typeof data !== "object") return null;

    const participants =
        (data.contents &&
            data.contents.liveChatRenderer &&
            data.contents.liveChatRenderer.participantsList &&
            data.contents.liveChatRenderer.participantsList.liveChatParticipantsListRenderer &&
            data.contents.liveChatRenderer.participantsList.liveChatParticipantsListRenderer.participants) ||
        (data.continuationContents &&
            data.continuationContents.liveChatContinuation &&
            data.continuationContents.liveChatContinuation.participantsList &&
            data.continuationContents.liveChatContinuation.participantsList.liveChatParticipantsListRenderer &&
            data.continuationContents.liveChatContinuation.participantsList.liveChatParticipantsListRenderer.participants) ||
        null;

    if (!Array.isArray(participants) || participants.length === 0) return null;

    const owner = participants.find(ytcc_participantHasOwnerBadge);
    if (owner) return ytcc_channelInfoFromParticipant(owner);

    // Single unverified entry is still worth using; a multi-item list
    // without an Owner badge is too ambiguous.
    if (participants.length === 1) return ytcc_channelInfoFromParticipant(participants[0]);
    return null;
  }

  function ytcc_getCurrentChannelInfo() {
    if (ytcc_currentChannelInfo) {
      if (!ytcc_isChannelConfirmed()) ytcc_recheckSupportButton();
      return ytcc_currentChannelInfo;
    }

    ytcc_currentChannelInfo = ytcc_detectChannelFromSupportButton()
        || ytcc_detectChannelFromInitialData()
        || ytcc_detectChannelFromMetaTags()
        || ytcc_detectChannelFromInlineData();
    return ytcc_currentChannelInfo;
  }

  const YTCC_HANDLE_RETRY_MS = 5 * 60 * 1000;

  const YTCC_HANDLE_TIMEOUT_MS = 15000;

  const ytcc_lookedUpHandles = new Map();

  const ytcc_handleLookups = new Map();

  function ytcc_getCurrentChannelHandle() {
    const channelInfo = ytcc_getCurrentChannelInfo();
    if (!channelInfo) return null;
    return channelInfo.handle || ytcc_lookedUpHandles.get(channelInfo.id) || null;
  }

  async function ytcc_fetchChannelHandle(channelId) {
    const response = await fetch(`/channel/${encodeURIComponent(channelId)}`, {
      signal: AbortSignal.timeout(YTCC_HANDLE_TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    // Make sure the page is about this channel before trusting its URL.
    if (!html.includes(`"externalId":"${channelId}"`)) return null;
    const match = html.match(/"vanityChannelUrl":"((?:[^"\\]|\\.)*)"/);
    const path = match && ytcc_decodeJsonString(match[1]).match(/\/(@[^/?#]+)/);
    // Non-Latin handles are percent-encoded in the URL.
    return path ? ytcc_asHandle(decodeURIComponent(path[1])) : null;
  }

  function ytcc_lookUpChannelHandle(channelId) {
    const last = ytcc_handleLookups.get(channelId);
    if (last && (ytcc_lookedUpHandles.has(channelId) || Date.now() - last.startedAt < YTCC_HANDLE_RETRY_MS)) {
      return last.promise;
    }
    const promise = ytcc_fetchChannelHandle(channelId).then((handle) => {
      if (handle) ytcc_lookedUpHandles.set(channelId, handle);
      else console.warn(`YTCC: no handle found for channel ${channelId}; not recording history for now.`);
    }).catch((e) => {
      console.warn(`YTCC: failed to look up the handle of channel ${channelId}; not recording history for now.`, e);
    });
    ytcc_handleLookups.set(channelId, { startedAt: Date.now(), promise });
    return promise;
  }

  // ====================================================================
  // 6. STYLIZE AND ROW APPEARANCE
  // ====================================================================

  const ytcc_keyToNodes = new Map();

  function ytcc_registerNode(key, node) {
    if (!ytcc_keyToNodes.has(key)) ytcc_keyToNodes.set(key, new Set());
    ytcc_keyToNodes.get(key).add(node);
  }

  function ytcc_unregisterOne(node) {
    const key = node.dataset.ytccAuthorKey;
    if (key && ytcc_keyToNodes.has(key)) {
      ytcc_keyToNodes.get(key).delete(node);
      if (ytcc_keyToNodes.get(key).size === 0) ytcc_keyToNodes.delete(key);
    }
  }

  function ytcc_unregisterNode(node) {
    if (!node || !node.dataset) return;
    ytcc_unregisterOne(node);
    node.querySelectorAll("[data-ytcc-author-key]").forEach(ytcc_unregisterOne);
  }

  // ----- "Owner chip" shape mirroring -----
  let ytcc_ownerBadgeMetrics = null;

  function ytcc_captureOwnerBadgeMetrics(authorNameEl) {
    if (!authorNameEl) return;
    const cs = window.getComputedStyle(authorNameEl);
    ytcc_ownerBadgeMetrics = {
      borderRadius: cs.borderRadius && cs.borderRadius !== "0px" ? cs.borderRadius : "8px",
      padding: cs.padding && cs.padding !== "0px" ? cs.padding : "2px 6px",
      fontWeight: cs.fontWeight || "500",
    };
  }

  function ytcc_getOwnerBadgeMetrics() {
    return ytcc_ownerBadgeMetrics || {
      borderRadius: "8px",
      padding: "2px 6px",
      fontWeight: "500",
    };
  }

  const YTCC_TEXT_STYLES = {
    bold: { button: "B", property: "fontWeight", value: "bold" },
    italic: { button: "I", property: "fontStyle", value: "italic" },
    underline: { button: "U", property: "textDecoration", value: "underline" },
    strikethrough: { button: "S", property: "textDecoration", value: "line-through" }
  };

  const YTCC_STYLIZE_SIZE = { min: 50, max: 200, step: 5, normal: 100, unit: "%" };

  const YTCC_MARK_SIZE = { min: 4, max: 16, step: 1, normal: 8, unit: "px" };

  const YTCC_ROW_PADDING = 24;

  function ytcc_readSize(value, range) {
    const size = Number(value);
    return size >= range.min && size <= range.max ? size : range.normal;
  }

  function ytcc_readTextStyles(value) {
    const names = String(value || "").split(" ");
    return Object.keys(YTCC_TEXT_STYLES).filter((name) => names.includes(name));
  }

  // ----- Author effects -----
  const YTCC_THEME_INK = "var(--ytcc-text)";

  const YTCC_AUTHOR_EFFECTS = {
    aurora: { label: "Aurora", cycle: 5, inks: ["#FF4FB8FF", "#9B6DFFFF", "#23BFE8FF"] },
    iridescent: { label: "Iridescent", cycle: 5, inks: ["#3FC8F5FF", "#9B82FFFF", "#FF6FD0FF"] },
    rainbow: { label: "Rainbow", cycle: 2.5, inks: [] },
    foil: { label: "Foil", cycle: 5, inks: ["#D9A227FF", "#FFE9A0FF", "#9A6410FF"] },
    starlight: { label: "Starlight", cycle: 3.4, inks: [YTCC_THEME_INK, "#23BFE8FF"] },
    shimmer: { label: "Shimmer", cycle: 2.5, inks: [YTCC_THEME_INK, YTCC_THEME_INK] },
    lava: { label: "Lava", cycle: 5, inks: ["#FFC400FF", "#FF6A00FF", "#E0115FFF"] },
    ember: { label: "Ember", cycle: 1.7, inks: [YTCC_THEME_INK, "#FF6D00FF", "#DD2C00FF"] },
    glitch: { label: "Glitch", cycle: 2.5, inks: [YTCC_THEME_INK, "#FF4FB8FF", "#23BFE8FF"] },
    prism: { label: "Prism", cycle: 3.3, inks: [YTCC_THEME_INK, "#FF4FB8FF", "#23BFE8FF"] },
    jitter: { label: "Jitter", cycle: 2, inks: [YTCC_THEME_INK] },
    electric: { label: "Electric", cycle: 2.5, inks: [YTCC_THEME_INK, "#B48CFFFF", "#23BFE8FF"] },
    paper: { label: "Paper", cycle: 3.4, inks: [YTCC_THEME_INK, "#FF4FB8FF", "#23BFE8FF"] }
  };

  const YTCC_INK_COUNT = 3;

  function ytcc_readEffect(value) {
    return Object.keys(YTCC_AUTHOR_EFFECTS).includes(value) ? value : "";
  }

  function ytcc_readInk(effect, index, value) {
    const fallback = YTCC_AUTHOR_EFFECTS[effect].inks[index];
    return fallback && /^#[0-9a-f]{8}$/i.test(value) ? value : fallback;
  }

  const YTCC_PLAY_TIME = { min: 0, max: 60, step: 5, normal: 30, unit: "s" };

  const YTCC_MAX_ANIMATIONS = { min: 0, max: 50, step: 5, normal: YTCC_DEFAULT_SETTINGS.maxAnimations, unit: "" };

  function ytcc_readNumber(value, { min, max, normal }) {
    return typeof value === "number" && value >= min && value <= max ? value : normal;
  }

  function ytcc_readPlayTime(value) {
    return value === "always" ? Infinity : ytcc_readNumber(value, YTCC_PLAY_TIME);
  }

  const ytcc_plays = new WeakMap();

  const ytcc_playing = new Set();

  function ytcc_setRounds(el, play, rounds) {
    play.end = play.start + rounds * YTCC_AUTHOR_EFFECTS[play.effect].cycle;
    el.style.setProperty("--ytcc-plays", rounds === Infinity ? "infinite" : String(rounds));
  }

  function ytcc_limitPlaying() {
    const now = performance.now() / 1000;
    const limit = ytcc_readNumber(ytcc_loadSettings().maxAnimations, YTCC_MAX_ANIMATIONS);
    ytcc_playing.forEach((name) => {
      if (!name.isConnected || ytcc_plays.get(name).end <= now) ytcc_playing.delete(name);
    });
    for (const name of ytcc_playing) {
      if (ytcc_playing.size <= limit) break;
      const oldest = ytcc_plays.get(name);
      // Finish the round it is in, or skip it all if it has only just been added.
      const rounds = (now - oldest.start) / YTCC_AUTHOR_EFFECTS[oldest.effect].cycle;
      ytcc_setRounds(name, oldest, Math.ceil(Math.max(0, rounds - 0.02)));
      ytcc_playing.delete(name);
    }
  }

  function ytcc_playEffect(el, effect, time) {
    const last = ytcc_plays.get(el);
    if (!effect) {
      ytcc_plays.delete(el);
      ytcc_playing.delete(el);
      el.style.removeProperty("--ytcc-plays");
      return;
    }
    // Other style changes leave a name playing, or resting, as it was.
    if (last && last.effect === effect && last.time === time) return;

    const now = performance.now() / 1000;
    const { cycle } = YTCC_AUTHOR_EFFECTS[effect];
    const start = last && last.effect === effect ? last.start : now;
    const play = { effect, time, start, end: start };
    ytcc_plays.set(el, play);
    ytcc_setRounds(el, play, time && Math.max(1, Math.round(time / cycle)));

    ytcc_playing.delete(el);
    ytcc_playing.add(el);
    ytcc_limitPlaying();
  }

  function ytcc_applyEffect(el, effect, style = {}) {
    for (let index = 0; index < YTCC_INK_COUNT; index++) {
      const ink = effect ? ytcc_readInk(effect, index, style[`authorInk${index + 1}`]) : "";
      el.style.setProperty(`--ytcc-ink-${index + 1}`, ink || "");
    }
    el.style.setProperty("--ytcc-cycle", effect ? `${YTCC_AUTHOR_EFFECTS[effect].cycle}s` : "");
    if (effect) el.dataset.ytccEffect = effect;
    else delete el.dataset.ytccEffect;
  }

  // ----- Author chip -----
  const YTCC_EMOJI_PATTERN = /^(?:\p{Regional_Indicator}{2}|[0-9#*]\u20E3|\p{Extended_Pictographic}\p{Emoji_Modifier}?[\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}\p{Emoji_Modifier}?)*)$/u;

  function ytcc_readEmoji(value) {
    if (typeof value !== "string" || value.length > 64) return "";
    const emoji = value.trim().replace(/\uFE0F/g, "");
    return YTCC_EMOJI_PATTERN.test(emoji) ? emoji : "";
  }

  function ytcc_createEmojiImage(emoji) {
    const codes = Array.from(emoji, (char) => char.codePointAt(0).toString(16).padStart(4, "0"));
    const img = document.createElement("img");
    img.className = "ytcc-emoji-image";
    img.alt = emoji;
    img.draggable = false;
    // Must be set before src to have any effect.
    img.loading = "lazy";
    img.addEventListener("error", () => {
      const text = document.createElement("span");
      text.className = "ytcc-emoji-text";
      text.textContent = emoji;
      img.replaceWith(text);
    }, { once: true });
    img.src = `https://fonts.gstatic.com/s/e/notoemoji/15.1/${codes.join("_")}/72.png`;
    return img;
  }

  function ytcc_applyChip(node, emoji) {
    let chip = (node.querySelector(".ytcc-author-chip"));
    if (!emoji) {
      if (chip) chip.remove();
      return;
    }
    if (chip && chip.dataset.ytccEmoji === emoji) return;

    if (!chip) {
      const badges = node.querySelector("yt-live-chat-author-chip #chat-badges");
      if (!badges) return;
      chip = document.createElement("span");
      chip.className = "ytcc-author-chip";
      badges.after(chip);
    }
    const icon = document.createElement("span");
    icon.className = "ytcc-author-chip-icon";
    icon.appendChild(ytcc_createEmojiImage(emoji));
    chip.dataset.ytccEmoji = emoji;
    chip.replaceChildren(icon);
  }

  function ytcc_applyTextStyle(el, style, prefix) {
    if (!el) return;
    const size = ytcc_readSize(style[`${prefix}Size`], YTCC_STYLIZE_SIZE);
    const css = { fontWeight: [], fontStyle: [], textDecoration: [] };
    ytcc_readTextStyles(style[`${prefix}Style`]).forEach((name) => {
      css[YTCC_TEXT_STYLES[name].property].push(YTCC_TEXT_STYLES[name].value);
    });

    el.style.fontFamily = style[`${prefix}Font`] || "";
    el.style.fontSize = size === YTCC_STYLIZE_SIZE.normal ? "" : `${size}%`;
    el.style.fontWeight = css.fontWeight.join(" ");
    el.style.fontStyle = css.fontStyle.join(" ");
    el.style.textDecoration = css.textDecoration.join(" ");
    el.style.color = style[`${prefix}Color`] || "";
  }

  const YTCC_EFFECT_FIELDS = ["authorEffect", "authorInk1", "authorInk2", "authorInk3"];

  function ytcc_resolveStylize(node, styles) {
    const keys = ytcc_getAuthorClasses(node).map((name) => YTCC_CLASS_KEY_PREFIX + name);
    keys.push(node.dataset.ytccAuthorKey);
    const style = {};
    keys.forEach((key) => {
      const layer = Object.prototype.hasOwnProperty.call(styles, key) ? styles[key] : null;
      if (!layer || typeof layer !== "object") return;
      // A layer without a known effect leaves the effect below it alone.
      const effect = ytcc_readEffect(layer.authorEffect);
      if (effect) YTCC_EFFECT_FIELDS.forEach((field) => delete style[field]);
      Object.entries(layer).forEach(([field, value]) => {
        if (effect || !YTCC_EFFECT_FIELDS.includes(field)) style[field] = value;
      });
    });
    return style;
  }

  function ytcc_applyStylizeToNode(node, styles = ytcc_loadStylize()) {
    const key = node.dataset.ytccAuthorKey;
    if (!key) return;

    const style = ytcc_resolveStylize(node, styles);
    const authorEl = (node.querySelector("#author-name"));
    const messageEl = (node.querySelector("#message"));

    // An effect has its own colors.
    const effect = ytcc_readEffect(style.authorEffect);
    ytcc_applyTextStyle(authorEl, effect ? { ...style, authorColor: "" } : style, "author");
    ytcc_applyTextStyle(messageEl, style, "chat");

    if (authorEl) {
      const metrics = style.authorHighlight && !effect ? ytcc_getOwnerBadgeMetrics() : null;
      authorEl.style.backgroundColor = metrics ? style.authorHighlight : "";
      authorEl.style.borderRadius = metrics ? metrics.borderRadius : "";
      authorEl.style.padding = metrics ? metrics.padding : "";
      authorEl.style.display = metrics ? "inline-block" : "";
      // A bold name stays bold inside the chip.
      if (metrics && !authorEl.style.fontWeight) authorEl.style.fontWeight = metrics.fontWeight;
      ytcc_applyEffect(authorEl, effect, style);
      ytcc_playEffect(authorEl, effect, ytcc_readPlayTime(style.authorEffectTime));
    }

    ytcc_applyChip(node, ytcc_readEmoji(style.authorChip));

    node.style.backgroundColor = style.chatHighlight || "";
    node.classList.toggle("ytcc-stylized", !!style.chatHighlight);

    const markSize = ytcc_readSize(style.chatMarkSize, YTCC_MARK_SIZE);
    node.style.borderLeft = "";
    if (style.chatMark) node.style.borderLeft = `${markSize}px solid ${style.chatMark}`;
    node.style.paddingLeft = node.style.borderLeft ? `${YTCC_ROW_PADDING - markSize}px` : "";
  }

  function ytcc_updateAllNodesForKey(key) {
    if (key.startsWith(YTCC_CLASS_KEY_PREFIX)) {
      ytcc_reapplyAllStylize();
      return;
    }
    const nodes = ytcc_keyToNodes.get(key);
    if (!nodes) return;
    const styles = ytcc_loadStylize();
    nodes.forEach((node) => ytcc_applyStylizeToNode(node, styles));
  }

  function ytcc_reapplyAllStylize() {
    const styles = ytcc_loadStylize();
    ytcc_keyToNodes.forEach((nodes) => nodes.forEach((node) => ytcc_applyStylizeToNode(node, styles)));
  }

  function ytcc_applyAlternateRows(enabled) {
    document.documentElement.classList.toggle("ytcc-alt-rows", !!enabled);
  }

  // ====================================================================
  // 7. MENTIONS AND NOTIFICATIONS
  // ====================================================================

  // ===== Chat Match ========================================
  // ytcc_processNode looks for mentions of the viewer in every message
  // (see ytcc_highlightMentions):
  //
  //   - It's driven by the "Match mention (regex)" setting, so any viewer
  //     can supply their own misspelling patterns.
  //   - When that setting is empty or invalid, it falls back to an exact
  //     (escaped, non-pattern) match of the viewer's own handle - the same
  //     thing YouTube's own native mention highlight does.
  //   - Each match is wrapped in <span class="mention style-scope
  //     yt-live-chat-text-message-renderer">, YouTube's own native class,
  //     so it inherits YouTube's default mention styling with no
  //     ytcc-specific CSS - see ytcc_wrapMatchesInElement.

  function ytcc_wrapMatchesInElement(root, regex) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      // Text already wrapped as a mention (by YouTube, or by an earlier
      // pass) stays as it is.
      if (!node.parentElement.closest("span.mention")) textNodes.push(node);
    }

    let matchedAny = false;

    textNodes.forEach((textNode) => {
      const text = textNode.nodeValue;
      regex.lastIndex = 0;

      let match;
      let lastIndex = 0;
      let matchedHere = false;
      const fragment = document.createDocumentFragment();

      while ((match = regex.exec(text)) !== null) {
        if (match[0].length === 0) {
          // Avoid an infinite loop on zero-length matches (e.g. a regex
          // with only optional groups).
          regex.lastIndex++;
          continue;
        }
        matchedHere = true;

        if (match.index > lastIndex) {
          fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        }

        const span = document.createElement("span");
        span.className = "mention style-scope yt-live-chat-text-message-renderer";
        span.textContent = match[0];
        fragment.appendChild(span);

        lastIndex = match.index + match[0].length;
      }

      if (matchedHere) {
        matchedAny = true;
        if (lastIndex < text.length) {
          fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
        }
        textNode.parentNode.replaceChild(fragment, textNode);
      }
    });

    return matchedAny;
  }

  let ytcc_mentionRegexCache = { key: null, regex: null };

  function ytcc_getMentionRegex() {
    const custom = (ytcc_loadSettings().mentionRegex || "").trim();
    const handle = ytcc_resolveCurrentUserHandle();
    const cacheKey = `${custom}|||${handle || ""}`;

    if (ytcc_mentionRegexCache.key === cacheKey) return ytcc_mentionRegexCache.regex;

    let regex = null;
    if (custom) {
      try {
        regex = new RegExp(custom, "gi");
      } catch (e) {
        console.warn('YTCC: invalid "Match mention (regex)" pattern, falling back to an exact handle match.', e);
      }
    }

    if (!regex && handle) {
      const escaped = handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      regex = new RegExp(escaped, "gi");
    }

    ytcc_mentionRegexCache = { key: cacheKey, regex };
    return regex;
  }

  // ===== Mention Notifications ===============================
  function ytcc_isNotificationSupported() {
    return typeof Notification !== "undefined";
  }

  function ytcc_ensureNotificationPermission() {
    if (typeof Notification === "undefined") {
      console.warn("YTCC: the Notifications API isn't available in this browser.");
      return Promise.resolve(false);
    }
    if (Notification.permission === "granted") return Promise.resolve(true);
    if (Notification.permission === "denied") {
      console.warn("YTCC: notification permission is blocked for this site; allow it in the browser's site settings.");
      return Promise.resolve(false);
    }
    try {
      // Older Safari only supports the callback form, so handle both.
      return new Promise((resolve) => {
        const maybePromise = Notification.requestPermission((result) => resolve(result === "granted"));
        if (maybePromise && typeof maybePromise.then === "function") {
          maybePromise.then((result) => resolve(result === "granted"), () => resolve(false));
        }
      });
    } catch (e) {
      console.warn("YTCC: failed to request notification permission.", e);
      return Promise.resolve(false);
    }
  }

  function ytcc_isTabFocused() {
    try {
      return window.top.document.hasFocus();
    } catch (e) {
      return document.hasFocus();
    }
  }

  function ytcc_getMessageText(el) {
    let text = "";
    el.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.nodeValue;
      } else if (child.nodeName === "IMG") {
        text += child.alt || child.getAttribute("aria-label") || "";
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        text += ytcc_getMessageText(child);
      }
    });
    return text.trim();
  }

  function ytcc_findMessageNode(node, id) {
    if (node.isConnected) return node;
    if (!id) return null;
    const all = document.querySelectorAll("yt-live-chat-text-message-renderer");
    for (const candidate of all) {
      if (candidate.id === id) return candidate;
    }
    return null;
  }

  const ytcc_notifiedNodes = new WeakSet();

  function ytcc_notifyIfMention(node) {
    if (!node || node.nodeName !== "YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER") return;
    if (ytcc_notifiedNodes.has(node)) return;

    const data = ytcc_nodeDataMap.get(node);
    if (!data || !data.message || !data.message.querySelector("span.mention")) return;
    if (!ytcc_loadSettings().notifyOnMention) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (ytcc_isTabFocused()) return;

    ytcc_notifiedNodes.add(node);

    const id = node.id;
    const options = { body: ytcc_getMessageText(data.message) };
    if (id) options.tag = id;

    let notification;
    try {
      notification = new Notification(data.author.innerText.trim(), options);
    } catch (e) {
      console.warn("YTCC: failed to show mention notification.", e);
      return;
    }

    notification.onclick = (event) => {
      try {
        if (event && event.preventDefault) event.preventDefault();

        // Bring the tab to the foreground, then focus the chat frame.
        try { window.top.focus(); } catch (e) { /* cross-origin top */ }
        window.focus();

        const target = ytcc_findMessageNode(node, id);
        if (target) target.scrollIntoView({ block: "center" });
      } catch (e) {
        console.warn("YTCC: failed to handle mention notification click.", e);
      } finally {
        notification.close();
      }
    };
  }

  // ====================================================================
  // 8. MESSAGE PROCESSING
  // ====================================================================

  const ytcc_nodeDataMap = new WeakMap();

  function ytcc_highlightMentions(data) {
    const regex = ytcc_getMentionRegex();
    if (!regex || !data.message) return;
    if (ytcc_wrapMatchesInElement(data.message, regex)) {
      console.log(`YTCC: mention matched in message: ${data.message.innerText}`);
    }
  }

  let ytcc_chatIndex = 0;

  function ytcc_processNode(node) {
    if (node && node.nodeName === "YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER") {
      const data = {
        node: node,
        author: node.querySelector("#author-name"),
        message: node.querySelector("#message")
      };
      // innerText makes the browser lay the page out, so read it once and share it.
      data.authorName = data.author.innerText;

      // Alternate background color
      if (ytcc_chatIndex % 2 === 0) {
        data.node.classList.add("ytcc-alt");
      }
      ytcc_chatIndex++;

      // If this is a genuine channel-owner message, capture the real
      // pill shape YouTube renders it with, so our "Author highlight"
      // can mimic it exactly. Their resolved channel identity also
      // doubles as a reliable source for History's "current channel".
      if (data.author.classList.contains("owner")) {
        ytcc_captureOwnerBadgeMetrics(data.author);
      }

      // Resolve author identity (for "Visit channel" + persistent styles)
      data.channelInfo = ytcc_getAuthorChannelInfo(node);
      data.authorKey = ytcc_getAuthorKey(data.authorName, data.channelInfo);
      if (data.author.classList.contains("owner")) {
        ytcc_confirmCurrentChannel(data.channelInfo, data.authorName);
      }
      node.dataset.ytccAuthorKey = data.authorKey;
      ytcc_registerNode(data.authorKey, node);
      ytcc_applyStylizeToNode(node);
      ytcc_recordHistory(data.authorKey);

      // The full "data" object is cached here (rather than closing over it
      // in a per-node handler) so the delegated 'click'/'contextmenu'
      // listeners on #chat (see ytcc_start) can look it up by ancestor
      // node instead of every message wiring its own listeners.
      ytcc_nodeDataMap.set(node, data);

      ytcc_highlightMentions(data);
    }
  }

  function ytcc_processNodeSafely(node) {
    try {
      ytcc_processNode(node);
    } catch (e) {
      console.warn("YTCC: failed to process a chat message.", e, node);
    }
  }

  function ytcc_mutationObserver(mutations) {
    mutations.forEach((mutation) => {
      if (mutation.type === "childList") {
        mutation.addedNodes.forEach((added) => {
          ytcc_processNodeSafely(added);
          // Only live additions notify - the initial backlog scan below
          // calls ytcc_processNode directly, so old messages never do.
          ytcc_notifyIfMention(added);
        });
        mutation.removedNodes.forEach(ytcc_unregisterNode);
      }
    });
  }

  function ytcc_getMessageDataFromEvent(e) {
    const authorEl = e.target && e.target.closest && e.target.closest("#author-name");
    if (!authorEl) return null;
    const node = authorEl.closest("yt-live-chat-text-message-renderer");
    if (!node) return null;
    return ytcc_nodeDataMap.get(node) || null;
  }

  function ytcc_handlePhotoClick(e) {
    const photo = e.target && e.target.closest && e.target.closest("yt-img-shadow");
    if (!photo || !photo.closest("yt-live-chat-text-message-renderer")) return false;
    e.stopPropagation();
    const img = photo.querySelector("img");
    if (img && img.src) {
      const fullSizeUrl = img.src.replace(/=s\d+-/, "=s1024-");
      window.open(fullSizeUrl, "_blank", "noopener,noreferrer");
    }
    return true;
  }

  // ====================================================================
  // 9. CHAT INPUT
  // Caret tracking and click-to-mention, then spam send, then segmented chats.
  // ====================================================================

  // ===== Chat Mention ======================================

  let ytcc_savedCaretOffset = null;

  function ytcc_getInputBox() {
    const panel = document.querySelector("#input-panel");
    const inputField = panel && panel.querySelector("yt-live-chat-text-input-field-renderer");
    return inputField ? inputField.querySelector("#input") : null;
  }

  function ytcc_inputPlainText(inputBox) {
    return inputBox ? (inputBox.innerText || inputBox.textContent || "") : "";
  }

  function ytcc_selectionOffsetIn(inputBox) {
    const selection = document.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const start = range.startContainer;
    if (start !== inputBox && !inputBox.contains(start)) return null;
    const prefix = document.createRange();
    prefix.selectNodeContents(inputBox);
    try {
      prefix.setEnd(range.startContainer, range.startOffset);
    } catch (e) {
      return null;
    }
    return prefix.toString().length;
  }

  function ytcc_setCaretOffset(inputBox, offset) {
    const textLength = ytcc_inputPlainText(inputBox).length;
    let remaining = Math.max(0, Math.min(offset == null ? textLength : offset, textLength));

    const walker = document.createTreeWalker(inputBox, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const len = node.nodeValue.length;
      if (remaining <= len) {
        const range = document.createRange();
        range.setStart(node, remaining);
        range.collapse(true);
        const selection = document.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      remaining -= len;
    }

    const range = document.createRange();
    range.selectNodeContents(inputBox);
    range.collapse(false);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function ytcc_captureCaretOffset() {
    const inputBox = ytcc_getInputBox();
    if (!inputBox) return;
    const text = ytcc_inputPlainText(inputBox);
    if (!text) {
      ytcc_savedCaretOffset = 0;
      return;
    }
    const offset = ytcc_selectionOffsetIn(inputBox);
    if (offset != null) ytcc_savedCaretOffset = offset;
  }

  function ytcc_trackInputSelection() {
    const inputBox = ytcc_getInputBox();
    if (!inputBox) return false;
    if (inputBox.dataset.ytccTracked) return true;
    inputBox.dataset.ytccTracked = "true";

    document.addEventListener("selectionchange", ytcc_captureCaretOffset);
    inputBox.addEventListener("input", ytcc_captureCaretOffset);
    inputBox.addEventListener("keyup", ytcc_captureCaretOffset);
    inputBox.addEventListener("click", ytcc_captureCaretOffset);
    inputBox.addEventListener("focus", ytcc_captureCaretOffset);

    return true;
  }

  function ytcc_ensureInputSelectionTracking() {
    ytcc_whenAvailable(ytcc_trackInputSelection);
  }

  function ytcc_mentionAuthor(mention, event) {
    if (!ytcc_loadSettings().clickToMention) return;
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    const inputBox = ytcc_getInputBox();
    if (!inputBox) return;

    const insert = `${mention} `;
    // Snapshot before the click-driven focus change can rebuild the box.
    const offsetAtClick = ytcc_savedCaretOffset;

    setTimeout(function () {
      const box = ytcc_getInputBox();
      if (!box) return;
      box.focus();

      const currentText = ytcc_inputPlainText(box);
      const offset = currentText.length === 0
          ? 0
          : Math.max(0, Math.min(offsetAtClick == null ? currentText.length : offsetAtClick, currentText.length));

      ytcc_setCaretOffset(box, offset);

      if (document.execCommand) {
        document.execCommand("insertText", false, insert);
      } else {
        const sel = document.getSelection();
        if (sel && sel.rangeCount > 0) {
          sel.getRangeAt(0).deleteContents();
          sel.getRangeAt(0).insertNode(document.createTextNode(insert));
        }
      }

      ytcc_savedCaretOffset = offset + insert.length;
      ytcc_setCaretOffset(box, ytcc_savedCaretOffset);
    }, 0);
  }

  // ===== Spam send =============================================
  // Holding Option (Mac) / Alt (elsewhere) while sending a chat - via
  // Enter or the send button - keeps the text in the input box. YouTube
  // clears the box itself on send, so the contents are snapshotted just
  // before that happens (capture-phase listeners run first) and put back
  // as soon as the box is seen to have been emptied.
  function ytcc_isMac() {
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    return /mac/i.test(platform);
  }

  let ytcc_pendingRestore = null;

  function ytcc_cancelPendingRestore() {
    if (!ytcc_pendingRestore) return;
    ytcc_pendingRestore.observer.disconnect();
    clearTimeout(ytcc_pendingRestore.timer);
    ytcc_pendingRestore = null;
  }

  function ytcc_inputBoxIsEmpty(box) {
    return !ytcc_inputPlainText(box).trim() && !box.querySelector("img");
  }

  function ytcc_preserveInputOnSend() {
    if (!ytcc_loadSettings().spamSend) return;
    const box = ytcc_getInputBox();
    if (!box || ytcc_inputBoxIsEmpty(box) || ytcc_needsSegmenting(box)) return;

    ytcc_cancelPendingRestore();
    const savedHtml = box.innerHTML;

    const restore = () => {
      ytcc_cancelPendingRestore();
      // Skip if something has already been typed since the send.
      if (!ytcc_inputBoxIsEmpty(box)) return;
      box.innerHTML = savedHtml;
      box.dispatchEvent(new InputEvent("input", { bubbles: true }));
      if (document.activeElement === box) {
        const range = document.createRange();
        range.selectNodeContents(box);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    };

    const observer = new MutationObserver(() => {
      if (!ytcc_inputBoxIsEmpty(box)) return;
      observer.disconnect();
      setTimeout(restore, 0);
    });
    observer.observe(box, { childList: true, characterData: true, subtree: true });

    // If the send never clears the box (e.g. it was rejected), give up.
    ytcc_pendingRestore = {
      observer,
      timer: setTimeout(ytcc_cancelPendingRestore, 2000)
    };
  }

  // ===== Segmented chats =======================================
  // A message over YouTube's character limit can't be sent: YouTube
  // disables the send button and ignores Enter. With this feature both
  // stay usable, and each press sends only as much of the message as
  // fits (ending in "...") and leaves the rest in the box, until what is
  // left fits and is sent the normal way.
  //
  // YouTube's own #count element (characters remaining, negative when
  // over) decides whether a message is too long. Sending goes through the
  // same event YouTube's Enter handler fires, so its own checks (slow
  // mode, the limit) still apply to every segment.

  const YTCC_SEGMENT_ELLIPSIS = "...";

  const YTCC_DEFAULT_EMOTE_COST = 10;

  const YTCC_SEND_EVENT = "yt-live-chat-send-message";

  let ytcc_segmentJustSent = false;

  let ytcc_watchedSendButton = null;

  function ytcc_queryInputBar(box, selector) {
    const bar = box.closest("yt-live-chat-message-input-renderer");
    return bar && bar.querySelector(selector);
  }

  function ytcc_remainingCharacters(box) {
    const count = ytcc_queryInputBar(box, "#count");
    return count ? parseInt(count.textContent, 10) : NaN;
  }

  function ytcc_needsSegmenting(box) {
    return !!box && ytcc_remainingCharacters(box) < 0 && ytcc_loadSettings().segmentedChats;
  }

  function ytcc_readInputUnits(box) {
    const field = box.closest("yt-live-chat-text-input-field-renderer");
    const emoteCost = (field && field.data && field.data.emojiCharacterCount) || YTCC_DEFAULT_EMOTE_COST;
    const units = [];
    const read = (parent) => {
      parent.childNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          // By code point, so an emoji is never cut in half.
          for (const char of node.nodeValue) units.push({ content: char, cost: char.length });
        } else if (node.nodeName === "IMG") {
          // Channel emotes have an ID; standard emoji count as their own text.
          units.push({ content: node.cloneNode(true), cost: node.dataset.emojiId ? emoteCost : node.alt.length });
        } else if (node.nodeName === "SPAN") {
          read(node);
        } else if (node.nodeType === Node.ELEMENT_NODE && node.textContent) {
          // YouTube's mention element: can't be cut.
          units.push({ content: node.cloneNode(true), cost: node.textContent.length });
        }
      });
    };
    read(box);
    return units;
  }

  function ytcc_writeInputUnits(box, units) {
    box.replaceChildren(...units.map(({ content }) =>
        typeof content === "string" ? content : content.cloneNode(true)));
    box.normalize();
    box.focus();

    // YouTube only grays out the excess with the caret inside the text.
    const range = document.createRange();
    const last = box.lastChild;
    range.selectNodeContents(last && last.nodeType === Node.TEXT_NODE ? last : box);
    range.collapse(false);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    box.dispatchEvent(new InputEvent("input", { bubbles: true }));
  }

  function ytcc_splitFirstSegment(units, limit) {
    const isSpace = (unit) => typeof unit.content === "string" && /\s/.test(unit.content);
    const trim = (list) => {
      let start = 0;
      let end = list.length;
      while (start < end && isSpace(list[start])) start++;
      while (end > start && isSpace(list[end - 1])) end--;
      return list.slice(start, end);
    };

    const message = trim(units);
    // Only surrounding spaces put it over the limit.
    if (ytcc_unitsCost(message) <= limit) return { segment: message, rest: [] };

    const available = limit - YTCC_SEGMENT_ELLIPSIS.length;
    let fits = 0;
    let used = 0;
    while (used + message[fits].cost <= available) used += message[fits++].cost;

    // The message doesn't start with a space, so 0 means there is none.
    let cut = fits;
    while (cut > 0 && !isSpace(message[cut])) cut--;
    if (cut === 0) cut = fits;

    return {
      segment: [
        ...trim(message.slice(0, cut)),
        { content: YTCC_SEGMENT_ELLIPSIS, cost: YTCC_SEGMENT_ELLIPSIS.length }
      ],
      rest: trim(message.slice(cut))
    };
  }

  function ytcc_unitsCost(units) {
    return units.reduce((total, unit) => total + unit.cost, 0);
  }

  function ytcc_sendFirstSegment(box) {
    // Slow mode: YouTube wouldn't send anything yet.
    if (ytcc_queryInputBar(box, "#send-button[countdown-active]")) return;

    const units = ytcc_readInputUnits(box);
    const limit = ytcc_unitsCost(units) + ytcc_remainingCharacters(box);
    const { segment, rest } = ytcc_splitFirstSegment(units, limit);

    ytcc_cancelPendingRestore();
    ytcc_writeInputUnits(box, segment);
    // The box fits the limit now, so this isn't intercepted again.
    box.dispatchEvent(new CustomEvent(YTCC_SEND_EVENT, { bubbles: true, composed: true }));

    // YouTube empties the box as it sends.
    if (!ytcc_inputBoxIsEmpty(box)) {
      console.warn("YTCC: YouTube didn't send the message segment; putting the message back.");
      ytcc_writeInputUnits(box, units);
      return;
    }
    ytcc_segmentJustSent = true;
    if (rest.length) ytcc_writeInputUnits(box, rest);
  }

  function ytcc_onSendAttempt(e) {
    if (e.type === "click" && !(e.target.closest && e.target.closest("#send-button"))) return;
    const box = ytcc_getInputBox();
    if (!ytcc_needsSegmenting(box)) return;
    if (!box.closest("yt-live-chat-message-input-renderer").contains(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    ytcc_sendFirstSegment(box);
  }

  function ytcc_onEnterRepeat(e) {
    if (e.key !== "Enter") return;
    if (!e.repeat) {
      ytcc_segmentJustSent = false;
      return;
    }
    const box = ytcc_getInputBox();
    if (!ytcc_segmentJustSent || !box || !box.contains(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function ytcc_updateSendButton() {
    const box = ytcc_getInputBox();
    const sendButton = box && ytcc_queryInputBar(box, "#send-button");
    if (!sendButton) return;

    if (sendButton !== ytcc_watchedSendButton) {
      ytcc_watchedSendButton = sendButton;
      new MutationObserver(ytcc_updateSendButton)
          .observe(sendButton, { attributes: true, attributeFilter: ["countdown-active"] });
    }

    const button = sendButton.firstElementChild;
    if (!button || !(ytcc_remainingCharacters(box) < 0) || sendButton.hasAttribute("countdown-active")) return;
    button.disabled = !ytcc_needsSegmenting(box);
  }

  // ====================================================================
  // 10. INTERFACE
  // Context menu, dialogs, import/export, header button.
  // ====================================================================

  // ===== Author Context Menu ================================
  // Built from the same tp-yt-paper-listbox / tp-yt-paper-item custom
  // elements YouTube already uses on this page (see the chat-mode
  // switcher below), so it inherits YouTube's own theming for free.

  let ytcc_activeMenu = null;

  function ytcc_closeContextMenu() {
    if (ytcc_activeMenu) {
      ytcc_activeMenu.remove();
      ytcc_activeMenu = null;
      document.removeEventListener("click", ytcc_onDocumentClickCloseMenu, true);
      document.removeEventListener("keydown", ytcc_onEscCloseMenu, true);
    }
  }

  function ytcc_onDocumentClickCloseMenu(e) {
    if (ytcc_activeMenu && !ytcc_activeMenu.contains(e.target)) {
      ytcc_closeContextMenu();
    }
  }

  function ytcc_onEscCloseMenu(e) {
    if (e.key === "Escape") {
      ytcc_closeContextMenu();
      ytcc_closeDialog();
    }
  }

  function ytcc_openContextMenu(x, y, chatData) {
    ytcc_closeContextMenu();
    ytcc_closeDialog();

    const authorName = chatData.author.innerText;
    const key = chatData.authorKey;
    const channelInfo = chatData.channelInfo;

    const menu = document.createElement("div");
    menu.className = "ytcc-context-menu";

    const listbox = document.createElement("tp-yt-paper-listbox");
    listbox.setAttribute("role", "listbox");

    const header = document.createElement("div");
    header.className = "ytcc-context-menu-header";
    header.innerText = authorName;
    listbox.appendChild(header);

    const visitItem = document.createElement("tp-yt-paper-item");
    visitItem.className = "ytcc-context-menu-item";
    visitItem.innerText = "Visit channel";
    if (!channelInfo) {
      visitItem.setAttribute("disabled", "");
      visitItem.title = "Couldn't determine this viewer's channel link";
    } else {
      visitItem.addEventListener("click", () => {
        window.open(channelInfo.url, "_blank", "noopener,noreferrer");
        ytcc_closeContextMenu();
      });
    }
    listbox.appendChild(visitItem);

    const stylizeItem = document.createElement("tp-yt-paper-item");
    stylizeItem.className = "ytcc-context-menu-item";
    stylizeItem.innerText = "Stylize\u2026";
    stylizeItem.addEventListener("click", () => {
      ytcc_closeContextMenu();
      ytcc_openStylizeDialog(authorName, key);
    });
    listbox.appendChild(stylizeItem);

    const historyItem = document.createElement("tp-yt-paper-item");
    historyItem.className = "ytcc-context-menu-item";
    historyItem.textContent = "History\u2026";
    const historyCount = Object.keys(ytcc_loadHistoryWithPending()[key] || {}).length;
    const historyBadge = document.createElement("span");
    historyBadge.className = "ytcc-menu-badge";
    historyBadge.textContent = historyCount;
    historyItem.appendChild(historyBadge);
    historyItem.addEventListener("click", () => {
      ytcc_closeContextMenu();
      ytcc_openHistoryDialog(authorName, key);
    });
    listbox.appendChild(historyItem);

    menu.appendChild(listbox);
    document.body.appendChild(menu);

    // Keep the menu inside the viewport.
    const rect = menu.getBoundingClientRect();
    const posX = Math.min(x, window.innerWidth - rect.width - 8);
    const posY = Math.min(y, window.innerHeight - rect.height - 8);
    menu.style.left = `${Math.max(8, posX)}px`;
    menu.style.top = `${Math.max(8, posY)}px`;

    ytcc_activeMenu = menu;
    // Deferred so the contextmenu event that opened this doesn't
    // immediately trigger the outside-click close handler.
    setTimeout(() => {
      document.addEventListener("click", ytcc_onDocumentClickCloseMenu, true);
      document.addEventListener("keydown", ytcc_onEscCloseMenu, true);
    }, 0);
  }

  function ytcc_formatTimestamp(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function ytcc_getChannelHistoryLink(name) {
    if (!name) return null;
    if (name.startsWith("@")) return `https://www.youtube.com/${name}`;
    if (/^UC[\w-]{22}$/.test(name)) return `https://www.youtube.com/channel/${name}`;
    if (/^[\w-]{11}$/.test(name)) return `https://www.youtube.com/watch?v=${name}`;
    return null;
  }

  // ===== Dialogs (Stylize / History / Settings) =============

  let ytcc_activeDialog = null;

  let ytcc_afterDialogClose = null;

  function ytcc_closeDialog() {
    if (!ytcc_activeDialog) return;
    ytcc_activeDialog.remove();
    ytcc_activeDialog = null;
    const after = ytcc_afterDialogClose;
    ytcc_afterDialogClose = null;
    if (after) after();
  }

  function ytcc_onEscCloseDialog(e) {
    if (e.key !== "Escape" || !ytcc_activeDialog) return;
    const openButton = (ytcc_activeDialog.querySelector('.ytcc-emoji-button[aria-expanded="true"], .ytcc-effect-button[aria-expanded="true"]'));
    if (openButton) {
      // Its own click handler closes the panel or list.
      openButton.click();
      return;
    }
    // The font input closes its own list.
    if (ytcc_activeDialog.querySelector(".ytcc-font-options:not([hidden])")) return;
    ytcc_closeDialog();
  }

  function ytcc_createDialog(className, html) {
    const overlay = document.createElement("div");
    overlay.className = "ytcc-dialog-overlay";

    const dialog = document.createElement("div");
    dialog.className = className;
    dialog.innerHTML = html;

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    dialog.querySelector(".ytcc-dialog-close").addEventListener("click", ytcc_closeDialog);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) ytcc_closeDialog();
    });

    ytcc_activeDialog = overlay;
    ytcc_afterDialogClose = null;
    return dialog;
  }

  // ----- Stylize dialog -----
  // Two sections, described by YTCC_STYLIZE_SECTIONS: "Author" changes the
  // author name, "Chat" the message. Choosing a "Special" effect swaps the
  // author's color and highlight rows for that effect's colors and play time. Each row has its own clear ("x")
  // button. Every color includes an alpha slider alongside the native color
  // swatch, since <input type="color"> alone has no alpha support.

  const YTCC_STYLIZE_SECTIONS = [
    {
      title: "Author",
      fields: [
        { field: "authorEffect", type: "effect", label: "Special", hint: "Special effect for the author name; replaces its color and highlight" },
        { field: "authorInk1", type: "color", label: "Ink", hint: "Main color of the effect", ink: 0 },
        { field: "authorInk2", type: "color", label: "Ink 2", hint: "Second color of the effect", ink: 1 },
        { field: "authorInk3", type: "color", label: "Ink 3", hint: "Third color of the effect", ink: 2 },
        { field: "authorEffectTime", type: "time", label: "Animate", hint: "About how long the effect plays when a message arrives; hovering the message plays it again", effectOnly: true },
        { field: "authorFont", type: "font", label: "Font", hint: "Font of the author name" },
        { field: "authorSize", type: "size", label: "Size", hint: "Text size of the author name", range: YTCC_STYLIZE_SIZE },
        { field: "authorStyle", type: "style", label: "Style", hint: "Text style of the author name" },
        { field: "authorColor", type: "color", label: "Color", hint: "Text color of the author name", defaultValue: "#FFFFFFB3", plainOnly: true },
        { field: "authorHighlight", type: "color", label: "Highlight", hint: "Background of the author name", defaultValue: "#00000000", plainOnly: true },
        { field: "authorChip", type: "emoji", label: "Chip", hint: "Emoji shown after the author's badges" }
      ]
    },
    {
      title: "Chat",
      fields: [
        { field: "chatFont", type: "font", label: "Font", hint: "Font of the message text" },
        { field: "chatSize", type: "size", label: "Size", hint: "Text size of the message text", range: YTCC_STYLIZE_SIZE },
        { field: "chatStyle", type: "style", label: "Style", hint: "Text style of the message text" },
        { field: "chatColor", type: "color", label: "Color", hint: "Text color of the message text", defaultValue: "#FFFFFFFF" },
        { field: "chatHighlight", type: "color", label: "Highlight", hint: "Background of the whole chat row", defaultValue: "#00000000" },
        { field: "chatMark", type: "color", label: "Mark", hint: "Color of a bar on the left edge of the chat row", defaultValue: "#F4643400" },
        { field: "chatMarkSize", type: "size", label: "Mark size", hint: "Width of the mark; raise the mark's opacity to show it", range: YTCC_MARK_SIZE }
      ]
    }
  ];

  const YTCC_GENERIC_FONTS = [
    "sans-serif", "serif", "monospace", "cursive", "fantasy",
    "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "ui-rounded"
  ];

  const YTCC_STYLIZE_HTML = {
    effect: (name) => `
          <div class="ytcc-font-combo">
            <button type="button" class="ytcc-setting-text ytcc-effect-button" aria-haspopup="listbox"
                    aria-label="${name}" aria-expanded="false"></button>
            <div class="ytcc-font-options ytcc-effect-options" role="listbox" aria-label="${name}" tabindex="-1" hidden></div>
          </div>`,
    font: (name) => `
          <div class="ytcc-font-combo">
            <input type="text" class="ytcc-setting-text ytcc-stylize-font" placeholder="Default"
                   autocomplete="off" spellcheck="false" aria-label="${name}">
            <div class="ytcc-font-options" hidden></div>
          </div>`,
    size: (name, { range }) => `
          <input type="range" class="ytcc-stylize-size" min="${range.min}" max="${range.max}"
                 step="${range.step}" aria-label="${name}">
          <span class="ytcc-stylize-size-value"></span>`,
    time: (name) => `
          <input type="range" class="ytcc-stylize-size" min="${YTCC_PLAY_TIME.min}" max="${YTCC_PLAY_TIME.max + YTCC_PLAY_TIME.step}"
                 step="${YTCC_PLAY_TIME.step}" aria-label="${name}">
          <span class="ytcc-stylize-size-value"></span>`,
    style: (name) => Object.entries(YTCC_TEXT_STYLES).map(([style, { button, property, value }]) => `
          <button type="button" class="ytcc-stylize-toggle" data-style="${style}" aria-pressed="false"
                  title="${style[0].toUpperCase()}${style.slice(1)}" aria-label="${name}: ${style}"
                  style="${property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value}">${button}</button>`).join(""),
    color: (name) => `
          <input type="color" class="ytcc-stylize-color" aria-label="${name}">
          <input type="range" class="ytcc-stylize-alpha" min="0" max="255" title="Opacity" aria-label="${name} opacity">`,
    emoji: (name) => `
          <button type="button" class="ytcc-emoji-button" aria-label="${name}" aria-expanded="false"></button>`
  };

  function ytcc_wireEffectRow(row, save) {
    const combo = (row.querySelector(".ytcc-font-combo"));
    const button = (row.querySelector(".ytcc-effect-button"));
    const list = (row.querySelector(".ytcc-effect-options"));
    let chosen = "";

    const labelOf = (effect) => (effect ? YTCC_AUTHOR_EFFECTS[effect].label : "None");

    function setOpen(open) {
      button.setAttribute("aria-expanded", String(open));
      list.hidden = !open;
      // The previews exist only while the list is open, so nothing animates unseen.
      list.replaceChildren(...(open ? ["", ...Object.keys(YTCC_AUTHOR_EFFECTS)] : []).map((effect) => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "ytcc-font-option ytcc-effect-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(effect === chosen));
        option.dataset.effect = effect;
        option.tabIndex = -1;
        const preview = document.createElement("span");
        preview.textContent = labelOf(effect);
        ytcc_applyEffect(preview, effect);
        option.appendChild(preview);
        return option;
      }));
      if (open) (list.querySelector('[aria-selected="true"]')).focus();
    }

    function show(value) {
      chosen = ytcc_readEffect(value);
      button.textContent = labelOf(chosen);
      setOpen(false);
    }

    button.addEventListener("click", () => {
      setOpen(list.hidden);
      if (list.hidden) button.focus();
    });
    // Keep the focus when pressing the button or an option: Safari doesn't
    // focus buttons, so the list would close before the click arrives.
    combo.addEventListener("mousedown", (e) => {
      if ((e.target).closest("button")) e.preventDefault();
    });
    combo.addEventListener("focusout", (e) => {
      if (!list.hidden && !combo.contains((e.relatedTarget))) setOpen(false);
    });
    list.addEventListener("click", (e) => {
      const option = ((e.target).closest(".ytcc-effect-option"));
      if (!option) return;
      const effect = option.dataset.effect;
      const changed = effect !== chosen;
      button.focus();
      show(effect);
      if (changed) save(effect);
    });
    list.addEventListener("keydown", (e) => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const options = (Array.from(list.children));
      const next = options[options.indexOf((document.activeElement)) + step];
      if (next) next.focus();
    });

    return { show };
  }

  function ytcc_wireFontRow(row, save) {
    const input = (row.querySelector(".ytcc-stylize-font"));
    const options = (row.querySelector(".ytcc-font-options"));

    function renderOptions(filter) {
      const needle = filter.trim().toLowerCase();
      options.textContent = "";
      YTCC_GENERIC_FONTS.filter((name) => name.includes(needle)).forEach((name) => {
        const option = document.createElement("div");
        option.className = "ytcc-font-option";
        option.textContent = name;
        option.style.fontFamily = name;
        // Keep focus in the input so choosing doesn't blur-close the list.
        option.addEventListener("mousedown", (e) => e.preventDefault());
        option.addEventListener("click", () => {
          input.value = name;
          options.hidden = true;
          save(name);
        });
        options.appendChild(option);
      });
      options.hidden = options.childElementCount === 0;
    }

    input.addEventListener("focus", () => renderOptions(""));
    input.addEventListener("click", () => {
      if (options.hidden) renderOptions("");
    });
    input.addEventListener("input", () => {
      renderOptions(input.value);
      save(input.value.trim());
    });
    input.addEventListener("blur", () => { options.hidden = true; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") options.hidden = true;
    });

    return {
      show(value) {
        input.value = value || "";
        options.hidden = true;
      }
    };
  }

  function ytcc_wireSizeRow(row, save, { range }) {
    const input = (row.querySelector(".ytcc-stylize-size"));
    const readout = row.querySelector(".ytcc-stylize-size-value");

    input.addEventListener("input", () => {
      const size = Number(input.value);
      readout.textContent = `${size}${range.unit}`;
      save(size === range.normal ? undefined : size);
    });

    return {
      show(value) {
        const size = ytcc_readSize(value, range);
        input.value = String(size);
        readout.textContent = `${size}${range.unit}`;
      }
    };
  }

  function ytcc_wireTimeRow(row, save) {
    const input = (row.querySelector(".ytcc-stylize-size"));
    const readout = row.querySelector(".ytcc-stylize-size-value");
    const { max, normal, unit } = YTCC_PLAY_TIME;

    function showReadout() {
      const time = Number(input.value);
      readout.textContent = time > max ? "Always" : `${time}${unit}`;
      input.setAttribute("aria-valuetext", readout.textContent);
    }

    input.addEventListener("input", () => {
      const time = Number(input.value);
      showReadout();
      save(time > max ? "always" : time === normal ? undefined : time);
    });

    return {
      show(value) {
        // "Always" is past the end of the slider, which stops at its last step.
        input.value = String(Math.min(ytcc_readPlayTime(value), Number(input.max)));
        showReadout();
      }
    };
  }

  function ytcc_wireStyleRow(row, save) {
    const buttons = (Array.from(row.querySelectorAll(".ytcc-stylize-toggle")));
    const isOn = (button) => button.getAttribute("aria-pressed") === "true";

    buttons.forEach((button) => button.addEventListener("click", () => {
      button.setAttribute("aria-pressed", String(!isOn(button)));
      save(buttons.filter(isOn).map((b) => b.dataset.style).join(" "));
    }));

    return {
      show(value) {
        const names = ytcc_readTextStyles(value);
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(names.includes(b.dataset.style))));
      }
    };
  }

  function ytcc_wireColorRow(row, save, { defaultValue }) {
    const colorInput = (row.querySelector(".ytcc-stylize-color"));
    const alphaInput = (row.querySelector(".ytcc-stylize-alpha"));

    const onChange = () => save(ytcc_combineHex8(colorInput.value, alphaInput.value));
    colorInput.addEventListener("input", onChange);
    alphaInput.addEventListener("input", onChange);

    return {
      show(value) {
        const fallback = ytcc_splitHex8(defaultValue);
        const { color, alpha } = ytcc_splitHex8(value, fallback.color, fallback.alpha);
        colorInput.value = color;
        alphaInput.value = String(alpha);
      }
    };
  }

  const YTCC_EMOJI_LIST_URL = "https://www.gstatic.com/youtube/img/emojis/emojis-png-15.1.json";

  const YTCC_EMOJI_COLUMNS = 8;

  let ytcc_emojiList = null;

  function ytcc_getFlagName(emoji) {
    if (!/^\p{Regional_Indicator}{2}$/u.test(emoji)) return "";
    const code = Array.from(emoji, (char) => String.fromCharCode(char.codePointAt(0) - 0x1F1E6 + 65)).join("");
    try {
      return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || "";
    } catch (e) {
      return "";
    }
  }

  function ytcc_toEmojiOption({ emojiId, searchTerms = [], shortcuts = [] }) {
    const flagName = ytcc_getFlagName(emojiId);
    const name = flagName ? `flag ${flagName}` : (shortcuts[0] || "").replace(/[:_]+/g, " ").trim();
    return {
      emoji: emojiId,
      name: name || emojiId,
      search: [name, ...searchTerms, ...shortcuts].join(" ").toLowerCase()
    };
  }

  function ytcc_loadEmojiList() {
    if (!ytcc_emojiList) {
      ytcc_emojiList = fetch(YTCC_EMOJI_LIST_URL).then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      }).then((entries) => entries
          .filter(({ emojiId }) => ytcc_readEmoji(emojiId) && !/\p{Emoji_Modifier}/u.test(emojiId))
          .map(ytcc_toEmojiOption));
      ytcc_emojiList.catch(() => { ytcc_emojiList = null; });
    }
    return ytcc_emojiList;
  }

  function ytcc_wireEmojiRow(row, save) {
    const button = (row.querySelector(".ytcc-emoji-button"));
    const panel = document.createElement("div");
    panel.className = "ytcc-emoji-panel";
    panel.hidden = true;
    panel.innerHTML = `
      <input type="text" class="ytcc-setting-text ytcc-emoji-search" placeholder="Search or paste an emoji"
             autocomplete="off" spellcheck="false" aria-label="Search emoji">
      <div class="ytcc-emoji-status" role="status"></div>
      <div class="ytcc-emoji-grid" role="group" aria-label="Emoji"></div>`;
    row.after(panel);

    const search = (panel.querySelector(".ytcc-emoji-search"));
    const status = panel.querySelector(".ytcc-emoji-status");
    const grid = (panel.querySelector(".ytcc-emoji-grid"));
    let list = [];
    let emptyMessage = "";

    function showChosen(emoji) {
      button.replaceChildren(...(emoji ? [ytcc_createEmojiImage(emoji)] : []));
    }

    function setOpen(open) {
      panel.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    }

    function renderGrid() {
      const pasted = ytcc_readEmoji(search.value);
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const matches = pasted
          ? [list.find(({ emoji }) => emoji === pasted) || { emoji: pasted, name: pasted, search: "" }]
          : list.filter((option) => words.every((word) => option.search.includes(word)));

      grid.replaceChildren(...matches.map(({ emoji, name }, index) => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "ytcc-emoji-option";
        option.dataset.emoji = emoji;
        option.title = name;
        option.setAttribute("aria-label", name);
        // One stop for the Tab key; the arrow keys do the rest.
        option.tabIndex = index === 0 ? 0 : -1;
        option.appendChild(ytcc_createEmojiImage(emoji));
        return option;
      }));
      grid.scrollTop = 0;
      status.textContent = matches.length ? "" : emptyMessage;
    }

    function open() {
      search.value = "";
      emptyMessage = "Loading emoji\u2026";
      setOpen(true);
      renderGrid();
      search.focus();
      panel.scrollIntoView({ block: "nearest" });
      ytcc_loadEmojiList().then((options) => {
        list = options;
        emptyMessage = "No emoji found.";
      }).catch((e) => {
        console.warn("YTCC: could not load the emoji list.", e);
        emptyMessage = "Couldn't load the emoji list. You can still paste an emoji above.";
      }).then(() => {
        renderGrid();
        panel.scrollIntoView({ block: "nearest" });
      });
    }

    function choose(emoji) {
      showChosen(emoji);
      setOpen(false);
      button.focus();
      save(emoji);
    }

    button.addEventListener("click", () => {
      if (panel.hidden) {
        open();
      } else {
        setOpen(false);
        button.focus();
      }
    });
    search.addEventListener("input", renderGrid);
    grid.addEventListener("click", (e) => {
      const option = ((e.target).closest(".ytcc-emoji-option"));
      if (option) choose(option.dataset.emoji);
    });
    panel.addEventListener("keydown", (e) => {
      const options = (Array.from(grid.children));
      if (e.target === search) {
        if (e.key === "Enter" && search.value.trim() && options.length) {
          e.preventDefault();
          choose(options[0].dataset.emoji);
        } else if (e.key === "ArrowDown" && options.length) {
          e.preventDefault();
          options[0].focus();
        }
        return;
      }
      const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -YTCC_EMOJI_COLUMNS, ArrowDown: YTCC_EMOJI_COLUMNS };
      if (!(e.key in steps)) return;
      e.preventDefault();
      const next = options[options.indexOf((e.target)) + steps[e.key]];
      if (next) next.focus();
      else if (e.key === "ArrowUp") search.focus();
    });

    return {
      show(value) {
        showChosen(ytcc_readEmoji(value));
        setOpen(false);
      }
    };
  }

  const YTCC_STYLIZE_WIRING = {
    effect: ytcc_wireEffectRow,
    font: ytcc_wireFontRow,
    size: ytcc_wireSizeRow,
    time: ytcc_wireTimeRow,
    style: ytcc_wireStyleRow,
    color: ytcc_wireColorRow,
    emoji: ytcc_wireEmojiRow
  };

  function ytcc_openStylizeDialog(authorName, key, afterClose) {
    ytcc_closeDialog();

    const existing = ytcc_loadStylize()[key] || {};

    const sectionsHtml = YTCC_STYLIZE_SECTIONS.map(({ title, fields }) => `
        <div class="ytcc-stylize-section" role="group" aria-label="${ytcc_escapeHtml(title)}">
          <div class="ytcc-stylize-heading">${ytcc_escapeHtml(title)}</div>
          ${fields.map((row) => {
            const { field, type, label, hint } = row;
            const name = ytcc_escapeHtml(`${title} ${label.toLowerCase()}`);
            return `
          <div class="ytcc-stylize-row" data-field="${field}" title="${ytcc_escapeHtml(hint)}">
            <span>${ytcc_escapeHtml(label)}</span>
            <div class="ytcc-stylize-row-controls">${YTCC_STYLIZE_HTML[type](name, row)}
              <button type="button" class="ytcc-stylize-clear" aria-label="Clear ${name}">✕</button>
            </div>
          </div>`;
          }).join("")}
        </div>`).join("");

    const dialog = ytcc_createDialog("ytcc-dialog ytcc-stylize-dialog", `
      <div class="ytcc-dialog-header">
        <span class="ytcc-dialog-title">Stylize ${ytcc_escapeHtml(authorName)}</span>
        <button type="button" class="ytcc-dialog-close" aria-label="Close">✕</button>
      </div>
      <div class="ytcc-dialog-body">${sectionsHtml}
      </div>
      <div class="ytcc-dialog-footer">
        <button type="button" class="ytcc-dialog-btn ytcc-stylize-clear-btn">Clear all</button>
      </div>
    `);
    ytcc_afterDialogClose = afterClose || null;

    function saveFields(values) {
      ytcc_mutateStylize((styles) => {
        const style = styles[key] || {};
        Object.entries(values).forEach(([field, value]) => {
          if (value || value === 0) style[field] = value;
          else delete style[field];
        });
        if (Object.keys(style).length > 0) styles[key] = style;
        else delete styles[key];
      }).then(() => ytcc_updateAllNodesForKey(key))
          .catch((e) => console.warn("YTCC: failed to save author styles.", e));
    }

    const rows = YTCC_STYLIZE_SECTIONS.flatMap(({ fields }) => fields).map((info) => {
      const { field, type } = info;
      const element = (dialog.querySelector(`.ytcc-stylize-row[data-field="${field}"]`));
      const onChange = type === "effect" ? changeEffect : (value) => saveFields({ [field]: value });
      const control = YTCC_STYLIZE_WIRING[type](element, onChange, info);
      element.querySelector(".ytcc-stylize-clear").addEventListener("click", () => {
        if (type === "effect") {
          control.show(undefined);
          changeEffect("");
        } else {
          showValue({ info, control }, undefined);
          saveFields({ [field]: undefined });
        }
      });
      return { info, element, control };
    });
    let effect = "";

    function showValue({ info, control }, value) {
      if (info.ink === undefined || !effect) {
        control.show(value);
        return;
      }
      const ink = ytcc_readInk(effect, info.ink, value);
      const themeText = document.documentElement.hasAttribute("dark") ? "#FFFFFFFF" : "#0F0F0FFF";
      control.show(ink === YTCC_THEME_INK ? themeText : ink);
    }

    function updateVisibility() {
      rows.forEach(({ info: { ink, effectOnly, plainOnly }, element }) => {
        if (ink !== undefined) element.hidden = !effect || ink >= YTCC_AUTHOR_EFFECTS[effect].inks.length;
        else element.hidden = effect ? !!plainOnly : !!effectOnly;
      });
    }

    function showStyle(style) {
      effect = ytcc_readEffect(style.authorEffect);
      rows.forEach((row) => showValue(row, style[row.info.field]));
      updateVisibility();
    }

    function changeEffect(value) {
      effect = value;
      const values = { authorEffect: value };
      rows.filter(({ info }) => info.ink !== undefined).forEach((row) => {
        values[row.info.field] = undefined;
        showValue(row, undefined);
      });
      updateVisibility();
      saveFields(values);
    }

    showStyle(existing);

    dialog.querySelector(".ytcc-stylize-clear-btn").addEventListener("click", () => {
      showStyle({});
      ytcc_mutateStylize((styles) => {
        delete styles[key];
      }).then(() => ytcc_updateAllNodesForKey(key))
          .catch((e) => console.warn("YTCC: failed to clear author styles.", e));
    });
  }

  // ----- History dialog -----
  function ytcc_openHistoryDialog(authorName, key) {
    ytcc_closeDialog();

    const history = ytcc_loadHistoryWithPending();
    const entries = Object.entries(history[key] || {})
        .sort((a, b) => new Date(b[1]) - new Date(a[1]));

    const rowsHtml = entries.length
        ? entries.map(([channel, iso]) => {
          const link = ytcc_getChannelHistoryLink(channel);
          const channelCell = link
              ? `<a href="${ytcc_escapeHtml(link)}" target="_blank" rel="noopener noreferrer" class="ytcc-history-channel-link">${ytcc_escapeHtml(channel)}</a>`
              : ytcc_escapeHtml(channel);
          return `
          <tr>
            <td>${channelCell}</td>
            <td>${ytcc_escapeHtml(ytcc_formatTimestamp(iso))}</td>
          </tr>
        `;
        }).join("")
        : `<tr><td colspan="2" class="ytcc-history-empty">No history recorded yet.</td></tr>`;

    const dialog = ytcc_createDialog("ytcc-dialog ytcc-history-dialog", `
      <div class="ytcc-dialog-header">
        <span class="ytcc-dialog-title">${ytcc_escapeHtml(authorName)} History</span>
        <button type="button" class="ytcc-dialog-close" aria-label="Close">\u2715</button>
      </div>
      <div class="ytcc-dialog-body">
        <div class="ytcc-history-table-wrap">
          <table class="ytcc-history-table">
            <thead>
              <tr><th>Channel</th><th>Time</th></tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
      <div class="ytcc-dialog-footer">
        <button type="button" class="ytcc-dialog-btn ytcc-clear-history-btn">Clear History</button>
      </div>
    `);

    dialog.querySelector(".ytcc-clear-history-btn").addEventListener("click", () => {
      ytcc_clearHistoryForKey(key)
          .then(() => ytcc_openHistoryDialog(authorName, key))
          .catch((e) => console.warn("YTCC: failed to clear history.", e));
    });
  }

  function ytcc_openSettingsDialog() {
    ytcc_closeDialog();
    ytcc_closeContextMenu();

    const settings = ytcc_loadSettings();
    const notifySupported = ytcc_isNotificationSupported();
    const myHandle = ytcc_resolveCurrentUserHandle();
    const mentionPlaceholder = myHandle ? `Defaults to ${myHandle}` : "Defaults to your handle";

    const dialog = ytcc_createDialog("ytcc-dialog ytcc-settings-dialog", `
      <div class="ytcc-dialog-header">
        <span class="ytcc-dialog-title">Chad Chat<span class="ytcc-dialog-version">v${ytcc_escapeHtml(YTCC_VERSION)}</span></span>
        <button type="button" class="ytcc-dialog-close" aria-label="Close">\u2715</button>
      </div>
      <div class="ytcc-dialog-body">
        <label class="ytcc-setting-row" title="Automatically switch from Top chat to Live chat on load">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="autoLiveChat" ${settings.autoLiveChat ? "checked" : ""}>
          <span>Auto-Live chat</span>
        </label>
        <label class="ytcc-setting-row" title="Highlight every other chat">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="alternateRows" ${settings.alternateRows ? "checked" : ""}>
          <span>Alternate rows</span>
        </label>
        <label class="ytcc-setting-row" title="Mention other chatters by left-clicking on their user handles">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="clickToMention" ${settings.clickToMention ? "checked" : ""}>
          <span>Click-to-mention</span>
        </label>
        <label class="ytcc-setting-row" title="Hold ${ytcc_isMac() ? "Option" : "Alt"} key to save chat when sending">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="spamSend" ${settings.spamSend ? "checked" : ""}>
          <span>Spam send</span>
        </label>
        <label class="ytcc-setting-row" title="Send a chat that is over the character limit in segments, one each time you send">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="segmentedChats" ${settings.segmentedChats ? "checked" : ""}>
          <span>Segmented chats</span>
        </label>
        <label class="ytcc-setting-row" title="Keep track of each chatter's most recent chats on each channel">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="trackHistory" ${settings.trackHistory ? "checked" : ""}>
          <span>Track history</span>
        </label>
        <div class="ytcc-settings-actions">
          <button type="button" class="ytcc-dialog-btn ytcc-import-history-btn" title="Import Chad Chat history file">Import history</button>
          <button type="button" class="ytcc-dialog-btn ytcc-export-history-btn" title="Export Chad Chat history file">Export history</button>
          <button type="button" class="ytcc-dialog-btn ytcc-clear-history-btn" title="Clear the entire chatter history">Clear history</button>
        </div>
        <label class="ytcc-setting-row${notifySupported ? "" : " ytcc-setting-row-disabled"}" title="${notifySupported ? "Send a notification when mentioned in chat" : "Notifications aren't supported in this browser"}">
          <input type="checkbox" class="ytcc-setting-checkbox" data-setting="notifyOnMention"${notifySupported && settings.notifyOnMention ? " checked" : ""}${notifySupported ? "" : " disabled"}>
          <span>Notify on mention</span>
        </label>
        <label class="ytcc-setting-row ytcc-setting-row-text" title="Custom regex for highlighting mentions in chat (empty is YouTube default)">
          <span>Match mention (regex)</span>
          <input type="text" class="ytcc-setting-text" data-setting="mentionRegex"
                 value="${ytcc_escapeHtml(settings.mentionRegex || "")}"
                 placeholder="${ytcc_escapeHtml(mentionPlaceholder)}">
        </label>
        <div class="ytcc-setting-row ytcc-setting-row-text" role="group" aria-labelledby="ytcc-class-styles-label"
             title="Stylize every chatter of a class. Each class takes precedence over the ones before it, and an author's own styles over all of them">
          <span id="ytcc-class-styles-label">Class styles</span>
          <div class="ytcc-class-styles">${YTCC_AUTHOR_CLASSES.map(({ key, label, title }) => `
            <button type="button" class="ytcc-dialog-btn ytcc-class-style-btn" data-class="${key}" title="Stylize ${title}">${label}</button>`).join("")}
          </div>
        </div>
        <label class="ytcc-setting-row" title="How many author names with a Special effect can animate at once (hovering a chat always plays its effect)">
          <span>Max animations</span>
          <input type="range" class="ytcc-setting-range" data-setting="maxAnimations" min="${YTCC_MAX_ANIMATIONS.min}"
                 max="${YTCC_MAX_ANIMATIONS.max}" step="${YTCC_MAX_ANIMATIONS.step}">
          <span class="ytcc-setting-range-value"></span>
        </label>
        <div class="ytcc-settings-actions">
          <button type="button" class="ytcc-dialog-btn ytcc-import-btn" title="Import Chad Chat settings file">Import settings</button>
          <button type="button" class="ytcc-dialog-btn ytcc-export-btn" title="Export Chad Chat settings file">Export settings</button>
        </div>
      </div>
      <div class="ytcc-dialog-footer">
        <a class="ytcc-dialog-link" href="https://x.com/_0fux_" target="_blank" rel="noopener noreferrer">𝕏 @_0fux_</a>
      </div>
    `);

    dialog.querySelectorAll(".ytcc-setting-checkbox").forEach((checkbox) => {
      checkbox.addEventListener("change", async () => {
        const key = checkbox.dataset.setting;

        // Enabling notifications requires permission first. The request
        // is kicked off synchronously from this click so the browser
        // still counts it as a user gesture; if permission isn't
        // granted, the box is reverted and false is what gets saved.
        if (key === "notifyOnMention" && checkbox.checked) {
          const granted = await ytcc_ensureNotificationPermission();
          if (!granted) checkbox.checked = false;
        }

        if (key === "alternateRows") ytcc_applyAlternateRows(checkbox.checked);

        ytcc_mutateSettings((settings) => {
          settings[key] = checkbox.checked;
        }).then(ytcc_updateSendButton).catch((e) => console.warn("YTCC: failed to save settings.", e));
      });
    });

    const maxInput = (dialog.querySelector(".ytcc-setting-range"));
    ytcc_showMaxAnimations(dialog, settings.maxAnimations);
    maxInput.addEventListener("input", () => {
      const maxAnimations = Number(maxInput.value);
      ytcc_showMaxAnimations(dialog, maxAnimations);
      ytcc_mutateSettings((settings) => {
        settings.maxAnimations = maxAnimations;
      }).then(ytcc_limitPlaying).catch((e) => console.warn("YTCC: failed to save settings.", e));
    });

    dialog.querySelectorAll(".ytcc-setting-text").forEach((input) => {
      input.addEventListener("input", () => {
        ytcc_mutateSettings((settings) => {
          settings[input.dataset.setting] = input.value;
        }).catch((e) => console.warn("YTCC: failed to save settings.", e));
      });
    });

    dialog.querySelectorAll(".ytcc-class-style-btn").forEach((button) => {
      button.addEventListener("click", () => {
        const { key, title } = YTCC_AUTHOR_CLASSES.find((authorClass) => authorClass.key === button.dataset.class);
        ytcc_openStylizeDialog(title, YTCC_CLASS_KEY_PREFIX + key, ytcc_openSettingsDialog);
      });
    });

    dialog.querySelector(".ytcc-clear-history-btn").addEventListener("click", () => {
      ytcc_clearAllHistory().catch((e) => console.warn("YTCC: failed to clear all history.", e));
    });
    dialog.querySelector(".ytcc-export-history-btn").addEventListener("click", ytcc_exportHistory);
    dialog.querySelector(".ytcc-import-history-btn").addEventListener("click", ytcc_importHistory);

    dialog.querySelector(".ytcc-dialog-version").addEventListener("click", ytcc_badgeTap);
    dialog.querySelector(".ytcc-export-btn").addEventListener("click", ytcc_exportSettings);
    dialog.querySelector(".ytcc-import-btn").addEventListener("click", () => ytcc_importSettings(dialog));
  }

  function ytcc_showMaxAnimations(dialog, value) {
    const input = (dialog.querySelector(".ytcc-setting-range"));
    input.value = String(ytcc_readNumber(value, YTCC_MAX_ANIMATIONS));
    dialog.querySelector(".ytcc-setting-range-value").textContent = input.value;
  }

  function ytcc_refreshSettingsDialog(dialog, settings) {
    dialog.querySelectorAll(".ytcc-setting-checkbox").forEach((checkbox) => {
      checkbox.checked = !!settings[checkbox.dataset.setting];
    });
    const regexInput = dialog.querySelector('[data-setting="mentionRegex"]');
    if (regexInput) regexInput.value = settings.mentionRegex || "";
    ytcc_showMaxAnimations(dialog, settings.maxAnimations);
    ytcc_limitPlaying();
    ytcc_applyAlternateRows(settings.alternateRows);
    ytcc_updateSendButton();
  }

  function ytcc_exportSettings() {
    ytcc_downloadJson({
      stylize: ytcc_loadStylize(),
      settings: { ...ytcc_loadSettings(), version: YTCC_VERSION }
    }, "chad-chat-settings");
  }

  function ytcc_importSettings(dialogForRefresh) {
    ytcc_pickJsonFile("settings", (parsed) => {
      const tasks = [];
      const importedStylize = parsed.stylize || parsed.marks;
      const hasStylize = !!importedStylize && typeof importedStylize === "object";

      if (hasStylize) tasks.push(ytcc_mutateStylize(() => importedStylize));

      let mergedSettings = null;
      if (parsed.settings && typeof parsed.settings === "object") {
        tasks.push(ytcc_mutateSettings((current) => {
          mergedSettings = Object.assign({}, YTCC_DEFAULT_SETTINGS, parsed.settings);
          if (!ytcc_isNotificationSupported()) mergedSettings.notifyOnMention = false;
          mergedSettings.score = Math.max(current.score || 0, mergedSettings.score || 0);
          return mergedSettings;
        }));
      }

      Promise.all(tasks).then(() => {
        if (hasStylize) ytcc_reapplyAllStylize();
        if (mergedSettings && dialogForRefresh) {
          ytcc_refreshSettingsDialog(dialogForRefresh, mergedSettings);
        }
        console.log("YTCC: settings imported successfully.");
      }).catch((e) => {
        console.warn("YTCC: failed to import settings file.", e);
      });
    });
  }

  function ytcc_exportHistory() {
    ytcc_downloadJson({ history: ytcc_loadHistoryWithPending() }, "chad-chat-history");
  }

  function ytcc_importHistory() {
    ytcc_pickJsonFile("history", (parsed) => {
      if (!parsed || !parsed.history || typeof parsed.history !== "object" || Array.isArray(parsed.history)) {
        console.warn("YTCC: failed to import history file: no history found in it.");
        return;
      }
      ytcc_pendingHistory.clear();
      ytcc_mutateHistory(() => parsed.history).then(() => {
        console.log("YTCC: history imported successfully.");
      }).catch((e) => {
        console.warn("YTCC: failed to import history file.", e);
      });
    });
  }

  function ytcc_badgeView(){if(document.getElementById("ytcc-badge-view"))return;const e=20,t=10,Q=JSON.parse(Array.from(atob("ITGrDKsBMYRh3w5BiGLCeD/lcuRoIv4esXUzm1ujayr1Dqt6XqhY9Hg/5XLkaCL+H7FgM5VB5Ttnogy9eE+yHKBjIOcUsQl8oVqxHmGoXrN2MZRe8Dl25xSxEnK1SrEeYahes3YxlG3eCFbnDL14X45g1Akz5QKzElqAZrF4TusM93gpnAzhIjPgbf4vYa5L43pdolm2djOqQf81YLdP8j8x6wzzNX+jDqBuY78Othl8slz4P2HnYPQtNOsO/DV9qF3hO3CiDMx2MbcMqwFI8wKjbiPrH6dtJfEap25O63WidibwAqZsI/QWqW5O63WidiX3AqBoKv8aqG4kmgLKaD/2G71oK/Eep2ormgLKaT/0Hr1rJfAdomMr8XO9ASDrG6l2JfYXpW4i8HO9ASDrG6B2IvUZpmMm8hfMB24="),(c,i)=>String.fromCharCode(c.charCodeAt(0)^[90,19,199,46,145][i%5])).join("")),n=Q.p.map(([z,b,c])=>[Array.from({length:z},(_,i)=>Array.from({length:z},(_,j)=>b>>(i*z+j)&1)),"#"+c.toString(16).padStart(6,"0")]),o=()=>n[7*Math.random()|0],l=document.createElement("div"),i=document.createElement("canvas"),r=document.createElement("button"),c=i.getContext("2d");l.id="ytcc-badge-view",l.tabIndex=-1,l.style.cssText="position:fixed;inset:0;z-index:2147483647;background:#111;outline:none;touch-action:none",i.style.cssText="display:block;width:100%;height:100%",r.type="button",r.textContent="✕",r.style.cssText="position:absolute;top:8px;right:10px;background:none;border:0;color:#aaa;font-size:20px;line-height:1;padding:4px;cursor:pointer",l.append(i,r),document.body.appendChild(l);let a,f=ytcc_loadSettings().score||0,s=0,d=0,m=!1,y=!1,u=Array.from({length:e},()=>Array(t).fill(null)),h=o(),w=Date.now(),p=0,x=0,g=0,v=0,E=0,b=0,k=1,S=0,_=0;const L=()=>{const n=window.devicePixelRatio||1;E=window.innerWidth,b=window.innerHeight,i.width=E*n,i.height=b*n,c.setTransform(n,0,0,n,0,0),k=Math.max(1,Math.floor(Math.min(E/t,(b-52)/e))),S=Math.floor((E-k*t)/2),_=52+Math.floor((b-52-k*e)/2)},T=(n,o,l)=>{for(let i=0;i<n.length;i++)for(let r=0;r<n[i].length;r++){if(!n[i][r])continue;const c=a.x+r+o,f=a.y+i+l;if(c<0||c>=t||f>=e)return!0;if(f>=0&&u[f][c])return!0}return!1},A=()=>{a={m:h[0],c:h[1],x:3,y:-2},h=o()},M=()=>{m=!0,a=null,g=Date.now(),v=setTimeout(H,7e3)},C=()=>{const n=a.m;for(let e=0;e<n.length;e++)for(let t=0;t<n[e].length;t++)if(n[e][t]){if(a.y+e<0)return M();u[a.y+e][a.x+t]=a.c}let o=0;for(let n=0;n<e;n++)u[n].every(Boolean)&&(o++,u.splice(n,1),u.unshift(Array(t).fill(null)));var l;o&&(d+=o,s+=100*o,s>f&&(f=s,l=f,ytcc_mutateSettings(e=>{(e.score||0)<l&&(e.score=l)}).catch(e=>console.warn("YTCC: failed to save settings.",e)))),A()},D=()=>{T(a.m,0,1)?C():a.y++},R=e=>{if(e.metaKey||e.ctrlKey)return;if(e.preventDefault(),e.stopImmediatePropagation(),m||!a)return;const t=e.key;if("ArrowLeft"===t||"a"===t)T(a.m,-1,0)||a.x--;else if("ArrowRight"===t||"d"===t)T(a.m,1,0)||a.x++;else if("ArrowUp"===t||"w"===t)(()=>{const e=a.m,t=e.length,n=[];for(let o=0;o<t;o++){n[o]=[];for(let l=0;l<t;l++)n[o][l]=e[t-l-1][o]}let o=0;T(n,0,0)&&(o=a.x>5?-1:1),T(n,o,0)||(a.x+=o,a.m=n)})();else if("ArrowDown"===t||"s"===t)D();else if(" "===t&&!e.repeat){for(;!T(a.m,0,1);)a.y++;C()}},I=e=>{e.metaKey||e.ctrlKey||(e.preventDefault(),e.stopImmediatePropagation())},z=(e,t,n,o)=>{c.fillStyle=n,c.fillRect(e,t,o,o),c.strokeStyle="#111",c.strokeRect(e,t,o,o)},B=()=>{const o=Date.now();if(m){if(x<e&&o-g>=90){for(let e=0;e<t;e++)u[x][e]=n[7*Math.random()|0][1];x++,g=o}}else o-w>1e3&&(D(),w=o);(()=>{c.fillStyle="#111",c.fillRect(0,0,E,b);for(let n=0;n<e;n++)for(let e=0;e<t;e++)z(S+e*k,_+n*k,u[n][e]||"#000",k);const n=Math.max(9,Math.min(14,.5*k));c.font=n+Q.f[0],c.textAlign="center",c.textBaseline="top",c.fillStyle="#444",Q.l.slice(0,5).forEach((e,o)=>c.fillText(e,S+k*t/2,_+2*k+o*n*1.5)),c.textAlign="left";for(let n=0;n<e;n++)for(let e=0;e<t;e++)u[n][e]&&z(S+e*k,_+n*k,u[n][e],k);if(a)for(let e=0;e<a.m.length;e++)for(let t=0;t<a.m[e].length;t++)a.m[e][t]&&a.y+e>=0&&z(S+(a.x+t)*k,_+(a.y+e)*k,a.c,k);c.strokeStyle="#444",c.lineWidth=2,c.strokeRect(S-1,_-1,k*t+2,k*e+2),c.lineWidth=1,c.font=Q.f[1],c.textBaseline="alphabetic",c.fillStyle=s===f?"#ffd600":"#2ba640",c.fillText(Q.l[5]+s,12,22),c.fillStyle="#2ba640",c.fillText(Q.l[6]+d,12,42),c.fillStyle="#ffd600",c.fillText(Q.l[7]+f,Math.min(150,E/2-20),22);const o=h[0],l=E-90,i=(4-o.length)/2;for(let e=0;e<o.length;e++)for(let t=0;t<o[e].length;t++)o[e][t]&&z(l+10*(i+t),8+10*(i+e),h[1],10)})(),p=requestAnimationFrame(B)};function H(){y||(y=!0,cancelAnimationFrame(p),clearTimeout(v),window.removeEventListener("keydown",R,!0),window.removeEventListener("keyup",I,!0),window.removeEventListener("keypress",I,!0),window.removeEventListener("resize",L),l.remove())}r.addEventListener("click",H),window.addEventListener("keydown",R,!0),window.addEventListener("keyup",I,!0),window.addEventListener("keypress",I,!0),window.addEventListener("resize",L),document.activeElement&&document.activeElement.blur&&document.activeElement.blur(),l.focus(),L(),A(),B()}
  let ytcc_badgeTaps=[];function ytcc_badgeTap(){const e=Date.now();ytcc_badgeTaps.push(e),ytcc_badgeTaps.length>5&&ytcc_badgeTaps.shift(),5===ytcc_badgeTaps.length&&e-ytcc_badgeTaps[0]<=3e3&&(ytcc_badgeTaps=[],ytcc_badgeView())}

  // ===== "Chad Chat" Header Button ============================

  const YTCC_ICON_SVG = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" focusable="false" fill="currentColor" style="pointer-events:none;display:block;width:100%;height:100%;">
<path d="m17.259 22.735c2.5162-0.63477 4.5892-2.2833 5.0628-2.9836 0.47358-0.70027 0.73205-1.5655 0.66922-3.3753-0.062829-1.8098-0.39184-3.4335-1.9786-5.0629-1.5867-1.6294-3.2689-2.4113-5.5866-2.4109-2.3177 4.15e-4 -3.6708 0.87232-4.4809 1.537-0.8101 0.66464-2.142 2.4767-2.3933 3.0468-0.092895 0.21077-0.22844 0.42614-0.46861 0.4344-0.14481 0.004977-0.26347-0.16508-0.42602-0.28672-0.26009-0.19463-0.53299-2.1992-0.66922-3.2547s-0.54939-2.2107 0.23277-2.4109c0.26765-0.068508 0.45421 0.12454 0.61757 0.077443 0.35419-0.10212 0.37172-0.43908 0.37172-0.43908s0.24101 0.11032 0.51219 0.12088c0.090392 0.003521 0.18414-0.004042 0.27342-0.030468 0.35715-0.10571 0.46555-0.42191 0.46555-0.42191s0.094249 0.044062 0.26231 0.042211c0.10084-0.00111 0.22825-0.018747 0.37782-0.072347 0.39885-0.14293 0.58193-0.63287 0.58193-0.63287s0.006003 0.16488 0.32366 0.13638c0.10588-0.0095 0.2464-0.040491 0.43286-0.10624 0.74584-0.26299 0.70282-1.8569 0.55284-2.7424-0.14998-0.88547-0.43482-2.3554-1.0475-2.7424-0.61266-0.38706-2.7996 0.006091-4.6555 0.45205-1.8559 0.44596-3.1474 1.1304-3.4334 1.7479 0 0-0.56316 3.577-0.58193 3.9479-0.018772 0.37084-0.64052 2.886-0.96019 4.9725-0.31967 2.0865-0.43276 3.7578-0.1597 4.6215 0.27305 0.86365 0.55006 2.9889 0.71254 3.5756 0.16249 0.58669 1.1022 1.3045 1.6876 1.2356 0.073175-0.008611 0.16847-0.011362 0.28019-0.00963 0.72618 0.011257 2.1462 0.21183 2.6939 0.22183l0.11029-0.001335c0.49742-0.026445 1.3674-0.12046 1.3674-0.12046s0.37776 0.17553 1.8331 0.54246c1.0005 0.25226 2.943 0.64283 4.8769 0.65606 0.87908 0.006012 1.7564-0.065939 2.5428-0.2642zm-2.8803-1.2219c-1.6726-0.011885-3.1482-0.30844-4.0135-0.53514-1.2587-0.32974-2.0514-0.62432-2.0514-0.62432s-0.99683 0.065426-1.427 0.08919l-0.14865 0.05946c-0.47368-0.008992-1.0665-0.049343-1.6946-0.05946-0.096623-0.001556-1.2151-0.18612-1.2784-0.17838-0.50629 0.06192-0.48575-0.24523-0.62432-0.77297-0.16571-0.63108-0.50202-2.1987-0.68378-3.1216-0.15676-0.79596 0.054238-2.4683 0.33071-4.3434s0.8142-4.1353 0.83044-4.4685c0.016235-0.33326 0.50329-3.5478 0.50329-3.5478 0.2474-0.5549 1.5764-0.76656 3.1815-1.1673 1.6051-0.40076 2.3711-0.63853 2.9135-0.2973 0.35067 0.63232 0.4289 1.5163 0.50541 2.3189 0.069923 0.73353-0.39829 0.43642-0.74324 0.56486-0.12936 0.048169-0.26994 0.38469-0.56486 0.38649-0.33914 0.002064-0.28522-0.018877-0.5054 0.08919-0.08044 0.039478-0.16744 0.14269-0.2973 0.23784-0.06517 0.047748-0.22756 0.035465-0.2973 0-0.23687-0.12045-0.39199-0.091511-0.47568-0.059458-0.13347 0.051119-0.21546 0.15794-0.32703 0.20811l-0.23784 0.20811c-0.18051 0.020872-0.26757 0-0.26757 0s-1.7972 0.22305-1.3676 4.073c0.38813 3.4778 0.54835 3.7116 1.4568 4.5189 0.13311 0.11831 0.50783 0.30188 1.0108 0.2973 0.3382-0.003084 0.9766-0.1377 1.2486-0.56486 0.29785-0.46768 1.5886-2.5243 2.2892-3.1216 0.70063-0.59727 1.6225-1.3375 3.627-1.3378 2.0045-3.75e-4 3.2413 0.33224 4.3108 1.4568 0.98861 1.0395 1.7813 2.1835 1.9324 4.1027 0.15034 1.9092 0.36609 2.0611-0.41622 3.0027-0.47982 0.57754-1.9169 1.8063-4.3405 2.4081-0.68233 0.16943-1.6181 0.18378-2.3784 0.17838z" fill-rule="evenodd"/>
<path d="m9.9784 17.719c-0.13936 0.65801 2.4663 1.879 5.2027 1.7541 2.7364-0.1249 4.8751-1.6446 4.727-2.1405-0.14804-0.49598-0.67653 0.71945-4.727 1.1s-5.0633-1.3715-5.2027-0.71351z" fill-rule="evenodd"/>
</svg>`;

  function ytcc_createSettingsButton() {
    const button = document.createElement("button");
    button.id = "ytcc-settings-button";
    button.type = "button";
    button.className = "ytcc-header-icon-button";
    button.title = "Chad Chat";
    button.setAttribute("aria-label", "Chad Chat");
    button.innerHTML = YTCC_ICON_SVG;

    button.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      ytcc_openSettingsDialog();
    });

    return button;
  }

  function ytcc_installSettingsButton() {
    if (document.getElementById("ytcc-settings-button")) return true;
    const contextMenuButton = document.querySelector("yt-live-chat-button#live-chat-header-context-menu");
    if (!contextMenuButton || !contextMenuButton.parentElement) return false;
    contextMenuButton.insertAdjacentElement("beforebegin", ytcc_createSettingsButton());
    return true;
  }

  function ytcc_ensureSettingsButtonInstalled() {
    ytcc_whenAvailable(ytcc_installSettingsButton);
  }

  // ===== "Loaded" Message ======================================

  const YTCC_LOADED_MESSAGE_ID = "ytcc-loaded-message";

  function ytcc_createLoadedMessage() {
    const message = document.createElement("yt-live-chat-viewer-engagement-message-renderer");
    message.id = YTCC_LOADED_MESSAGE_ID;
    message.className = "style-scope yt-live-chat-item-list-renderer";
    message.setAttribute("modern-style", "");
    message.title = "Chad Chat settings";
    message.data = {
      id: YTCC_LOADED_MESSAGE_ID,
      message: {
        runs: [
          { text: "YouTube Chad Chat", bold: true },
          { text: "\n" },
          { text: `YouTube Chad Chat ${YTCC_VERSION} loaded!` },
        ],
      },
    };
    return message;
  }

  function ytcc_fillLoadedMessage(message) {
    const scope = "style-scope yt-live-chat-viewer-engagement-message-renderer";
    if (!message.querySelector("#message")) {
      message.innerHTML = `<div id="card" class="${scope}">
<yt-icon id="icon" class="${scope}"></yt-icon>
<div id="content" class="${scope}"><div id="message-container" class="${scope}"><span id="message" class="${scope}">
<span class="bold" style="font-weight:500;">YouTube Chad Chat</span><br><span>YouTube Chad Chat ${ytcc_escapeHtml(YTCC_VERSION)} loaded!</span>
</span></div></div></div>`;
    }
    const icon = message.querySelector("#icon");
    if (!icon) return;
    // YouTube hides the icon when `data` names none.
    icon.removeAttribute("hidden");
    if (icon.querySelector(".ytcc-loaded-icon")) return;
    icon.innerHTML = `<span class="ytcc-loaded-icon yt-icon-shape style-scope yt-icon ytSpecIconShapeHost">${YTCC_ICON_SVG}</span>`;
  }

  function ytcc_appendLoadedMessage(items, message) {
    const scroller = items.closest("#item-scroller");
    const atBottom = !!scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
    items.appendChild(message);
    ytcc_fillLoadedMessage(message);
    // Once more after YouTube's element has rendered, in case it renders late.
    requestAnimationFrame(() => {
      ytcc_fillLoadedMessage(message);
      if (atBottom) scroller.scrollTop = scroller.scrollHeight;
    });
  }

  function ytcc_postLoadedMessage() {
    if (document.getElementById(YTCC_LOADED_MESSAGE_ID)) return true;
    const items = document.querySelector("yt-live-chat-item-list-renderer #items");
    if (!items) return false;
    const message = ytcc_createLoadedMessage();
    ytcc_appendLoadedMessage(items, message);
    const watcher = new MutationObserver(() => {
      if (message.isConnected) return;
      const current = document.querySelector("yt-live-chat-item-list-renderer #items");
      if (current) ytcc_appendLoadedMessage(current, message);
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => watcher.disconnect(), YTCC_WAIT_MS);
    return true;
  }

  // ====================================================================
  // 11. STARTUP
  // Everything that runs on load lives in ytcc_start(); nothing else in this file executes on load.
  // ====================================================================

  function ytcc_start() {
    // Save batched history as soon as the tab is hidden or closed.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") ytcc_flushHistory();
    });
    window.addEventListener("pagehide", ytcc_flushHistory);

    document.addEventListener("keydown", ytcc_onEscCloseDialog, true);

    // Segmented chats. Enter is taken over at YouTube's own send event
    // rather than at the key press, so Enter still picks a suggestion
    // while the emoji or mention list is open.
    document.addEventListener("keydown", ytcc_onEnterRepeat, true);
    document.addEventListener(YTCC_SEND_EVENT, ytcc_onSendAttempt, true);
    document.addEventListener("click", ytcc_onSendAttempt, true);
    // Deferred until YouTube has finished updating the button itself.
    document.addEventListener("yt-live-chat-text-input-field-renderer-character-count-changed",
        () => queueMicrotask(ytcc_updateSendButton), true);

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || !e.altKey || e.shiftKey || e.isComposing) return;
      const box = ytcc_getInputBox();
      if (!box || !box.contains(e.target)) return;
      ytcc_preserveInputOnSend();
    }, true);

    document.addEventListener("click", (e) => {
      if (!e.altKey || !e.target.closest || !e.target.closest("#send-button")) return;
      ytcc_preserveInputOnSend();
    }, true);

    const ytcc_settings = ytcc_loadSettings();
    ytcc_applyAlternateRows(ytcc_settings.alternateRows);

    // Notifications: without API support the setting is forced off; with
    // support, an enabled setting has its permission re-verified (and
    // re-requested if it's no longer granted).
    if (!ytcc_isNotificationSupported()) {
      if (ytcc_settings.notifyOnMention) {
        ytcc_mutateSettings((settings) => {
          settings.notifyOnMention = false;
        }).catch((e) => console.warn("YTCC: failed to save settings.", e));
      }
    } else if (ytcc_settings.notifyOnMention && Notification.permission !== "granted") {
      ytcc_ensureNotificationPermission().then(() => {
        // Only an explicit block turns the setting off. An unanswered or
        // dismissed prompt leaves it on, so it is asked again next load.
        if (Notification.permission !== "denied") return;
        return ytcc_mutateSettings((settings) => {
          settings.notifyOnMention = false;
        });
      }).catch((e) => console.warn("YTCC: failed to update notification setting.", e));
    }

    // Switch to Live Chat (only when "Auto-Live chat" is enabled)
    if (ytcc_settings.autoLiveChat) {
      document.querySelectorAll("tp-yt-paper-listbox tp-yt-paper-item")?.[1]?.click?.();
    }

    // Add custom stylesheet
    const styleNode = document.createElement("style");
    styleNode.type = "text/css";
    styleNode.id = "ytcc-stylesheet";
    styleNode.innerHTML = YTCC_STYLESHEET;
    document.head.appendChild(styleNode);

    // Add the "Chad Chat" settings button next to the header's own icon buttons
    ytcc_ensureSettingsButtonInstalled();

    // Track the chat input's caret position so ytcc_mentionAuthor can
    // restore it (see section 9, CHAT INPUT).
    ytcc_ensureInputSelectionTracking();

    // Chat Highlighter
    const chats = document.querySelector("#chat");
    if (chats) {
      // Process existing chats
      chats.querySelectorAll("yt-live-chat-text-message-renderer").forEach(ytcc_processNodeSafely);

      // Create observer and monitor for new chats
      const observer = new MutationObserver(ytcc_mutationObserver);
      observer.observe(chats, { childList: true, subtree: true });

      // Left click / right click on an author name: mention / context menu.
      // Delegated to #chat itself (one pair of listeners for the whole chat)
      // rather than wired per-message in ytcc_processNode - toggling
      // "Click-to-mention" off is then just the settings check inside
      // ytcc_mentionAuthor, with nothing to attach or detach per node.
      chats.addEventListener("click", (e) => {
        if (e.target.closest && e.target.closest("#" + YTCC_LOADED_MESSAGE_ID)) {
          e.preventDefault();
          e.stopPropagation();
          ytcc_openSettingsDialog();
          return;
        }
        if (ytcc_handlePhotoClick(e)) return;
        const data = ytcc_getMessageDataFromEvent(e);
        if (!data) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        ytcc_mentionAuthor(data.author.innerText, e);
      }, true);

      chats.addEventListener("contextmenu", (e) => {
        const data = ytcc_getMessageDataFromEvent(e);
        if (!data) return;
        e.preventDefault();
        e.stopPropagation();
        ytcc_openContextMenu(e.clientX, e.clientY, data);
      });
    }

    // Last: say in the chat that Chad Chat is loaded.
    ytcc_whenAvailable(ytcc_postLoadedMessage);
  }

  ytcc_start();
})();