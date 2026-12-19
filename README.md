<img src="icon.png" alt="" width="96" align="right">

# YouTube Chad Chat

A UserScript that enhances YouTube live chats like a Chad: style the people you follow, see where they've been chatting, mention them with a click, get notified when they mention you, and send messages past the character limit.

- [Install](#install)
- [Quick start](#quick-start)
- [Features](#features)
- [Settings](#settings)
- [Your data](#your-data)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## Install

1. Install a UserScript manager, such as [Tampermonkey](https://www.tampermonkey.net/) (Chrome, Edge, Firefox, Opera) or [Userscripts](https://github.com/quoid/userscripts) (Safari).
2. Open one of the scripts below, and your manager should offer to install it. If you aren't sure which to pick, use the first.
3. Open or reload a YouTube live stream with chat.

| Script | Contents |
|---|---|
| [YouTube-Chad-Chat.user.js](https://github.com/x0fux/youtube-chad-chat/raw/main/YouTube-Chad-Chat.user.js) | Readable code, without the JSDoc |
| [YouTube-Chad-Chat.min.user.js](https://github.com/x0fux/youtube-chad-chat/raw/main/YouTube-Chad-Chat.min.user.js) | Minified, the smallest |
| [YouTube-Chad-Chat.full.user.js](https://github.com/x0fux/youtube-chad-chat/raw/main/YouTube-Chad-Chat.full.user.js) | The fully documented source |

All three do the same thing, so install only one. Each one updates from its own file.

## Quick start

| To do this | Do this                                                                              |
|---|--------------------------------------------------------------------------------------|
| Open the settings | Click the **Chad Chat** button (a flexed arm) in the chat header, next to YouTube's ⋮ menu |
| Mention someone | Click their name                                                                     |
| Style someone, see their history or visit their channel | Right-click their name                                                               |
| See a profile picture full size | Click it                                                                             |
| Send a message and keep its text | Hold <kbd>Option</kbd> (Mac) or <kbd>Alt</kbd> while sending                         |

## Features

### Chat display

- **💪 Auto-Live chat:** switches from *Top chat*, which hides some messages, to *Live chat* when the page loads.
- **💪 Alternate rows:** shades every other message and adds a line between them, so a busy chat is easier to read.
- **💪 Full-size profile pictures:** click a profile picture to open a large version in a new tab.
- **💪 Light and dark themes:** the dialogs follow YouTube's theme.

### Mentions

- **💪 Click-to-mention:** click a chat author's name to insert `@name` where your cursor is in the chat box.
- **💪 Highlighting:** mentions of you get YouTube's own mention style.
- **💪 Custom matching:** people misspell names. Enter a [regular expression](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions) under **Match mention (regex)** to choose what counts as a mention of you. For example, `@?ch[ao]d+` matches "chad", "@Chadd" and "chod". Case doesn't matter. If it's empty or invalid, your own handle is used.
- **💪 Notifications:** turn on **Notify on mention** to get a desktop notification when a new message mentions you while you're in another tab or app. Click it to jump to the message. Your browser will ask for permission the first time.

### Sending messages

- **💪 Spam send:** hold <kbd>Option</kbd> (Mac) or <kbd>Alt</kbd> while you press <kbd>Enter</kbd> or click the send button, and your text stays in the box, ready to send again.
- **💪 Segmented chats:** write past YouTube's character limit and send anyway. Each time you send, as much as fits goes out, ending in `...`, and the rest stays in the box for the next send. Messages are split between words where possible, and emoji and mentions are never cut in half. Slow mode still applies to every segment.

### Author menu

Right-click a name in chat to open a menu with:

- **💪 Visit channel**: opens their channel in a new tab. It's grayed out if the script can't tell which channel is theirs.
- **💪 Stylize…**: see [Stylize](#stylize).
- **💪 History…**: see [History](#history). The number is how many channels you've seen them chat on.

### Stylize

Make the people you care about stand out. Right-click a name and choose **Stylize…** to change how that person looks in every live chat:

| Option | Author (the name) | Chat (the message) |
|---|---|---|
| **Special** | An effect for the name, in your choice of colors. See [Special effects](#special-effects) | – |
| **Font** | Any font installed on your computer, or a generic one from the list | Same |
| **Size** | 50% to 200% | Same |
| **Style** | Bold, italic, underline and strikethrough, in any combination | Same |
| **Color** | Text color, with opacity | Same |
| **Highlight** | A rounded chip behind the name, like the one YouTube gives the channel owner | A background behind the whole row |
| **Chip** | An emoji after the name, last in line after YouTube's verified, moderator and member icons. Search the list, or paste any emoji | – |
| **Mark** | – | A colored bar on the left edge of the row, with opacity |
| **Mark size** | – | Width of the mark, 4px to 16px. To show the mark, raise the opacity next to its color |

This works on your own name too, if you want your own messages to stand out.

#### Special effects

Aurora, Iridescent, Rainbow, Foil, Starlight, Shimmer, Lava, Ember, Glitch, Prism, Jitter, Electric and Paper.

- An effect replaces the name's Color and Highlight with up to three **Ink** colors. Your color and highlight are kept, and come back when you pick **None**. Font, Size and Style still apply.
- Names animate for about 30 seconds when a message arrives, then stay still. **Animate** changes that for each person, from 0 to 60 seconds or **Always**. Hover a message to play its effect again.
- At most 20 names animate at once, so busy chats stay readable. When there are more, the oldest ones come to rest. Change this with **Max animations** in the [settings](#settings).
- If your system is set to reduce motion, names don't animate.

The effects are adapted from [CSS Text Effects](https://github.com/ckissi/colorion-text-effects) by Colorion (MIT).

Changes are saved and shown as you make them. The ✕ next to an option clears just that option, and **Clear all** puts everything back to YouTube's look.

#### Class styles

Stylize everyone of a kind at once. Under **Class styles** in the [settings](#settings), pick **Chatter** (everyone), **Member**, **Verified**, **Mod** or **Owner** to open the same Stylize options for that class.

- Each class takes precedence over the ones before it, option by option. For example, if Chatter sets a font and Mod sets a color, moderators get both, and a moderator who is also a member gets Mod's color rather than Member's.
- Someone's own styles take precedence over all the classes. An option they don't set comes from their classes, so you can't turn a class's option off for one person, only replace it.
- A special effect always comes with its own ink colors, never with those chosen for another class's effect.
- Closing a class's Stylize options takes you back to the settings.

### History

See which channels' live chats someone has been in, and when you last saw them there. It's **off by default**; turn on **Track history** to start recording.

- Right-click a name and choose **History…** for a list of channels, newest first, with a link to each.
- Only chats you have open are recorded. Each person has one entry per channel, updated whenever they chat there again.
- **Clear History** in that list removes one person's history. **Clear history** in the settings removes everyone's right away, without asking first.

## Settings

Click the **Chad Chat** button in the chat header. Changes are saved right away.

| Setting | Default | What it does |
|---|---|---|
| Auto-Live chat | On | Switch from Top chat to Live chat on load |
| Alternate rows | On | Shade every other message |
| Click-to-mention | On | Click a name to mention that person |
| Spam send | On | Hold Option/Alt while sending to keep your text |
| Segmented chats | On | Send messages over the character limit in parts |
| Track history | Off | Record where and when people chat |
| Notify on mention | Off | Show a desktop notification when you're mentioned |
| Match mention (regex) | Your handle | What counts as a mention of you |
| Class styles | – | Stylize every chatter, member, verified account, moderator or owner at once. See [Class styles](#class-styles) |
| Max animations | 20 | How many names with a [special effect](#special-effects) can animate at once, from 0 to 50 |

### Import and export

Use these to back up your setup or move it to another browser. Files are JSON.

| File | Contains |
|---|---|
| `chad-chat-settings-….json` | Your settings and everyone's styles, class styles included |
| `chad-chat-history-….json` | Your recorded history |

Importing **replaces** what you have rather than adding to it, so export first if you want to keep a copy. Settings files exported by older versions still work.

## Your data

Settings, styles and history are stored in your browser, in YouTube's local storage. The script has no server and no analytics, and it sends your data nowhere. It asks YouTube for a channel's page when it needs that channel's handle for your history.

Clearing YouTube's site data in your browser also deletes all of it, so export anything you want to keep.

## Troubleshooting

- **The Chad Chat button is missing:** check that the script is enabled in your UserScript manager, then reload the page.
- **Notify on mention won't stay on:** notifications are blocked for YouTube. Allow them in your browser's site settings. If the option is grayed out, your browser doesn't support them.
- **Nothing is recorded in History:** check that **Track history** is on. Nothing is recorded while the script can't work out the streaming channel's handle.
- **Something else:** [open an issue](https://github.com/x0fux/youtube-chad-chat/issues). Include your browser, your UserScript manager, the version shown in the settings title, and any lines starting with `YTCC` in the browser console.

## Development

Edit only `YouTube-Chad-Chat.full.user.js`. The other two are generated from it:

```bash
npm install     # once
npm run build
```

Commit all three scripts together.
