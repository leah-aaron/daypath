# Daypath

A tiny, browser-based sketch of a calendar as a journey along a path. It can run with sample events or connect read-only to Google Calendar. The Google view loads seven days at a time from calendars you own under “My Calendars,” with a button to load the next seven days at the end of each loaded range.

## Open it

This version uses Three.js from a public CDN, so keep an internet connection available. It does not need Node.js or an install step.

1. In VS Code, open this folder: **File → Open Folder…**
2. Open **Terminal → New Terminal**.
3. Run:

   ```sh
   python3 -m http.server 8000
   ```

4. In your browser, visit [http://localhost:8000](http://localhost:8000).
5. To stop the local server, return to the terminal and press **Control+C**.

## Try it

- Scroll down or swipe down to walk forward to the next appointment; scroll or swipe up to go back. The date changes as you cross between days.
- Press the down or up arrow to move to the next or previous appointment.
- Use **Jump to a day** at the bottom right to travel directly to a sample day.
- Click an event card or its block on the path to select it.
- Right-click an appointment card and choose **Hide** to hide it. Use **Restore hidden** to bring hidden cards back.
- All-day events stay pinned at the top for their whole date.
- Select **Connect Google Calendar** to sign in with Google and load events. The prototype requests read-only access.

Hidden-event choices are saved in this browser. Calendar events are fetched for display and are not changed.
