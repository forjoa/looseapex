# marketing

the model: short gameplay reels that answer the community, every day. rally vendetta asks "what cars should we add?" and the comments become the roadmap. rally day posts "you said you could cut the track. so i added checkpoints" — a complaint turned into content and a feature. that loop is the marketing: players feel heard, the algorithm sees comments, the game gets better.

## rules

- one reel a day, 15-30 seconds, gameplay from second zero. no logos, no intros, no menus.
- hook in the first frame as on-screen text: a claim, a challenge or a question.
- every caption ends with a question that is easy to answer. comments are the currency.
- half the content answers a real comment or complaint: "you said x, so i did y". screenshot the comment into the reel.
- always say it is free and in the browser, link in bio. the link is the product.
- post the daily stage / rush hour as a daily challenge: "today's stage, beat 1:23.4".
- challenge links are shareable content: beat-my-time posts between friends do the distribution.

## content pillars

1. **you asked, i built it** — community requests shipped (cars, checkpoints, police, weather).
2. **daily challenge** — today's stage or rush hour, target time, leaderboard top 3.
3. **satisfying physics** — one perfect drift, snow slide, highway near-miss chain. no talking, engine sound up.
4. **what next?** — vote posts: which car, which stage, rain or snow. two options, comment to vote.
5. **dev honesty** — bundle size, fps on a bad laptop, a bug that was funny. solo dev building in public.
6. **milestones, made of players** — owner reference, 26 dec 2026: polvo rally's "casi 2.000 pilotos en el tramo de la semana" reel, the word gracias built out of player names, "pause it, can you find yours?", one person behind the game, caption ending "what should come next?". our version at every round number (100 / 500 / 1,000 / 2,000 pilots in the daily or weekly stage): the word gracias — or the number itself — formed by the public leaderboard display names, pause-and-find-yours hook, honest solo-dev framing, one question at the end. needs the analytics in docs/analytics.md to know the number is real and to pull the names; never fake a milestone. how: the owner's numbers page says which round number has really been passed, "names of the week" gives the names, and `node tools/gracias.mjs names.txt` (or `... names.txt 500`) writes the word with them, 1080x1920, everyone at least once. it refuses a number bigger than the list. names are what players chose to show in public, so read the list before posting it.

## first ten reels

1. "my friends got hooked on the game i made last night" — highway near-miss chain, score climbing.
2. "what cars should we add?" — garage lineup rotating, comments decide.
3. "you said the crossover doesn't look like my car. so i rebuilt it" — before/after forko.
4. "today's rush hour. same traffic for everyone. beat this" — daily challenge.
5. "a minute on the hard shoulder and the police come" — police taking points.
6. "snow stage, no brakes allowed" — full slide descent.
7. "it runs on this school chromebook" — fps counter visible.
8. "rain or snow for tomorrow's stage?" — vote.
9. "the bike is faster out of corners and terrible into them" — bike gameplay.
10. "send this link to a friend and make them beat your time" — challenge link demo.

## caption template

hook line. one line of context. free in your browser, link in bio. question.
hashtags: #browsergame #indiegame #solodev #rallygame #racinggame plus one specific to the reel.

## accounts

one handle everywhere, checked for availability before creating any: looseapex if free, playlooseapex otherwise. same avatar (the crossover, three-quarter view), same bio: "rally, drift, offroad, snow. free in your browser" + game link.

- **instagram** (required): reels are the main format; the community loop lives in comments.
- **tiktok** (required): same clips, native upload, this is where browser games explode.
- **youtube shorts** (required): same clips again; slower burn, searchable, lasts.
- **x** (optional, cheap): the "wtf this runs in a browser?????" format, daily challenge posts, dev honesty.
- **reddit** (later): r/webgames, r/indiegames style posts only when there is a real update; reddit punishes pure marketing.

accounts are created by the owner (phone/email verification). never share passwords in chat; connect instagram through the normal connector flow if publishing help is wanted.

## workflow

```mermaid
flowchart LR
    A[muse: research<br/>monid free api tiktok/youtube/reddit<br/>+ instagram connector] --> B[muse: today's reel brief<br/>hook, clip needed, caption, question]
    B --> C[owner or claude: gameplay clip<br/>export clip, in the game]
    C --> D[muse: caption + hashtags<br/>per platform]
    D --> E[owner publishes natively<br/>instagram, tiktok, shorts, x]
    E --> F[muse: read comments + metrics<br/>next day]
    F --> G[best comment or complaint<br/>becomes tomorrow's reel]
    G --> A
```

daily, about 20 minutes of owner time:
1. muse brings one reel brief backed by what is working (competitor hooks, trending formats, yesterday's comments).
2. drive it, then press export clip on the result or in the settings: a vertical 1080x1920 video with engine sound, ready to upload (v4.9, docs/export-clip.md). cinematic is the one to start from, roadside for sound, slow motion for one moment (v4.10, docs/cinematic-cameras.md). never a screen recording, a screenshot or a card.
3. muse writes hook text, caption and hashtags per platform.
4. owner uploads natively to instagram, tiktok and shorts (same file), x if it fits the format.
5. next day muse reads comments/metrics; the best question, complaint or request becomes the next reel ("you said x, so i did y") and, when it is a real feature, a note for claude.

weekly: muse summarises which hooks repeated, which mode people ask about, and what to stop doing. one numbers post a week max.

roles: muse does research, briefs, captions and analysis. claude builds features the comments ask for and any clip/replay tooling. owner records, publishes and is the human in comments. publishing always needs owner approval; nothing posts itself.

## what not to do

- no paid ads until organic posts prove a hook repeats.
- no posting without gameplay in the first second.
- no promising features in captions that are not already playable or in active development.
- no arguing in comments; every complaint is a future reel.
