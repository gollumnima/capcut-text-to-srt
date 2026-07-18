# CapCut Text to SRT

Convert manually added CapCut text into SRT subtitles.

## Why?

CapCut allows you to export **Auto Captions** as `.srt`, but **manually added text** cannot be exported as subtitle files.

If you've spent hours writing subtitles by hand, there's no built-in way to upload them to YouTube as captions.

This tool extracts text from your CapCut project and converts it into a standard `.srt` subtitle file.

## Features

- ✅ Automatically detects your local CapCut projects
- ✅ Search and select a project
- ✅ Automatically finds the main subtitle track
- ✅ Exports subtitles as `.srt`
- ✅ Saves the output to your Downloads folder

## Requirements

- macOS
- CapCut Desktop

## Installation

```bash
git clone https://github.com/YOUR_ID/capcut-text-to-srt.git
cd capcut-text-to-srt
npm install
npm start
```

## Usage

Run:

```bash
npm start
```

Select a CapCut project:

```
? Select a CapCut project

❯ London EP.2
  London EP.1
  Fox Shorts
```

The generated subtitle file will be saved to:

```
~/Downloads/PROJECT_NAME.srt
```

## Example

CapCut text:

```
안녕하세요.
오늘은 런던에 왔습니다.
```

Generated SRT:

```srt
1
00:00:00,000 --> 00:00:02,300
안녕하세요.

2
00:00:02,300 --> 00:00:05,600
오늘은 런던에 왔습니다.
```

The generated `.srt` can be uploaded directly to YouTube as a subtitle file.

## How it works

CapCut stores manually added text inside `draft_info.json`.

This tool:

1. Reads the CapCut project
2. Matches text materials with timeline segments
3. Finds the primary subtitle track
4. Generates a standard `.srt` file

## Notes

- Supports manually added text.
- Auto Captions are already exportable from CapCut and are not the target of this project.
- No CapCut project data is uploaded anywhere. Everything runs locally.

## License

MIT