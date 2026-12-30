# Dark Avenger

3D PvP arena in the browser (three.js). Fighters start on four roads, enter a two-floor desert arena, the gates close, and everyone fights for 10 minutes. Most points wins; ties go to most kills, fewest deaths, then damage. Play online (up to 8 people per room); bots fill every empty slot and always play on Hard.

Three modes:

- **Deathmatch**: the free-for-all described above. A kill is worth 1 point, or 2 in the last 2 minutes. The leader (3 points or more) carries a bounty: everyone sees a crown over them and on the map, and whoever kills them earns extra cash online.
- **3v3 Arena**: two teams of three on a round stone platform above a lava lake. One life per round, 3 minutes each; the first team to win 3 rounds takes the match. If time runs out, the team with more fighters standing wins the round, then the one with more health left. Damage is 25% lower than in Deathmatch so rounds do not end in one combo. A party is a room: create it, share the code with up to 2 friends, then start against bots or press **Find opponents** to be matched with another party.
- **Boss Raid**: up to 4 players against the Frost Titan on a square ice arena. Bots fill the empty spots, so one player is enough. The team wins by killing the boss within 5 minutes and loses if time runs out or everyone has fallen. There are no respawns in the raid, but each fallen fighter can be revived once: stand next to them and hold G for 4 seconds (two helpers take 2). Being hit interrupts it. Reconnecting does not revive anyone. The boss has three skills (Glacier Spikes, Frozen Sphere, Icicle Storm), each marked in red on the floor before it lands, and gets faster below 50% health.

**Camera**, the same in every mode: *Behind* follows over the shoulder. It turns with your movement and toward the opponent you are fighting, or by mouse (click the game to lock the pointer, Esc to release) and the left and right arrows. *From above* is a fixed view. Press V to switch and scroll to change the distance; both are also on the home screen and in the pause menu, and each view remembers its own distance.

Four classes, chosen on the home screen or in the lobby. Each class has its own items and equipped gear, starting from the Basic set. Cash is shared by all classes.

| Class | Role | Q, E, R |
| --- | --- | --- |
| Assassins | Fast melee, twin blades | Golden Whirl, Flash Slash, Ice Blade Rain |
| Berserker | Large muscular body, giant fists, most health | Skybreaker (leap and slam, draws the boss in the raid), Bull Charge, Earthshatter |
| Archer | Long range, light body, really draws the bow string (four own shop sets: Ranger's Green, Silverwind Archer, Shadow Huntress, Crimson Falcon) | Arrow Fan, Backstep Shot, Arrow Rain |
| Mage | Area magic, light body (four own shop sets: Arcane Scholar, Celestial Priestess, Frost Sorceress, Void Enchantress) | Frost Nova, Arcane Blink, Meteor |

The arena has a ground floor and an upper floor (3 m): a central pavilion, four platforms, bridges between them, stairs and ramps up. Walking off any open edge is an automatic hop down. Attacks only reach fighters on about the same height.

Settings (home screen and pause menu) has four pages: Graphics, Audio, General and Keyboard. Every key can be changed there and is saved in the browser.

Graphics can be set to Low, Medium or High. High adds planar reflections in the pools; Medium and High add ambient occlusion, volumetric light and motion blur. If High is too slow and no choice was saved, the game drops to Medium by itself. Settings and the pause menu also have Show FPS: frame rate, lowest rate in the last 3 seconds, GPU and CPU time per frame, and render resolution. Screen shake can be set to Off, Low or Full in the same places; it starts Off when the device asks for reduced motion.

    npm install
    cp .env.example .env     # then put your Postgres (Neon) address in it
    npm run admin -- xotiss  # create the admin account, asks for a password
    npm run dev      # http://localhost:5188, online server included
    npm run online   # build, then the release server on http://localhost:8787
    npm test         # two-floor, bounty and revive rules, login and admin, shop and cash, an online match with 4 clients and simulated ping, Boss Raid, then 3v3 with parties

Needs Node 22.13 or newer. The tests use a throwaway in-memory Postgres and never touch the real database; `REAL_DB=1 node test/account.mjs` runs the shop checks on the database from `.env` inside a transaction that is rolled back.

## Online

One Node process serves the page and the WebSocket (`/ws`), so a single address is enough. Same WiFi: open the IP address that `npm run online` prints. Over the internet: use any Node host with WebSocket support, build with `npm install && npm run build`, start with `npm start`. The port comes from `PORT`, the health check is `/health`. Rooms live in memory: run one process only, and a restart ends every match.

Behind a hosting proxy, set `IP_HEADER` to the header in which that proxy writes the visitor's address (see your host's documentation). Without it every player looks like one address and shares one limit; with a header that visitors can write themselves, the limits can be dodged. The server prints a warning when it looks unset. Use HTTPS: the login cookie is then marked Secure.

Public rooms: "Browse rooms" on the home screen lists open rooms and has the create and join by code controls. New rooms start Public (inviting a friend from the home screen makes a Private one); the host can switch between Public and Private (code or link only), start the match, and remove players (they cannot come back to that room). "Find match" joins the fullest waiting public room first. A match only starts when the host starts it; there is no countdown. Joining a room during a match means waiting for the next one. One account can host one public room.

Abuse limits: 6 connections per account and 40 per address (`PER_IP`), 15 wrong room codes per minute, 20 messages per second besides movement, 60 page loads per minute per address. A crash inside one match closes only that room. The page is sent compressed and with a Content-Security-Policy that only runs the game's own script. `test/abuse.mjs` covers these.

The page and the server must share one address: the login cookie and the WebSocket are only accepted from the same site. `MATCH_SECONDS=60` shortens online matches for testing.

The server computes all movement, damage and score; clients only send inputs. Your own movement is predicted locally, opponents are interpolated, and attacks are judged against the position the attacker saw (up to 0.3 seconds back).

### Docker on a VPS

`Dockerfile` and `compose.yml` run the game next to other containers: 512 MB and 1.5 CPU at most, read-only, no open ports. Measured with 80 players in 10 Deathmatch rooms: about 70 MB of memory and 30% of one core on an Apple M-series Mac, and 33 KB/s of upload per player.

    git clone https://github.com/geofannyher/dark-avenger.git && cd dark-avenger
    cp .env.example .env && chmod 600 .env            # then fill it in on the VPS; it is never in git
    docker compose up -d --build game                 # on the VPS, inside dark-avenger/
    curl localhost:8787/health                        # ok
    docker compose --profile quick up -d              # random trycloudflare.com address: docker compose logs quick
    docker compose --profile domain up -d             # own domain: needs TUNNEL_TOKEN in .env, public hostname pointing to http://game:8787
    docker compose logs -f game

To update, push from your computer, then on the VPS run `git pull` and `docker compose up -d --build game`; it ends running matches. Use one of the two profiles, not both.

## Cash and gear

New players own the Basic set and 500 cash. The other items are sold in the Shop, separately for each class: 5 sets for everyone, 3 more for the Berserker, 4 more for the Archer and 4 more for the Mage. Items can be sold in the Inventory for half their price; Basic gear is worth nothing and stays. After that, cash only comes from online play and is split by contribution. Each fight has a pot: in Deathmatch 120 per player and 60 per bot, scaled by how much of the match was played; in Boss Raid 100 per player and 50 per bot, and a lost raid pays 40% of that times the damage done to the boss. In 3v3 it is 110 per player and 55 per bot, paid in full once the rounds add up to 60 seconds of fighting; the losing side gets 60% of its share. Your cash is the pot times your share. Share counts damage plus 1,500 per kill in Deathmatch, and damage dealt plus twice the damage taken in Boss Raid. Bots' shares are not paid out. Killing the fighter with the bounty adds 25, at most 4 times per match. Hitting a second tab of your own account does not count. The numbers are `PRICE` and `CASH` in `src/gear.js`.

Balance, ownership and equipped gear belong to the account and are always read from the database. If the account server or database does not answer, or the page is opened as a file, only bot matches are available, the Shop is hidden and every item is unlocked.

## Accounts and admin

Players need a username (3 to 12 letters, numbers or underscores, unique regardless of upper or lower case) and a password. There is no password reset by email. Accounts live in Postgres (Neon) in the tables `account`, `session`, `item` and `ledger`, created on first start. `DATABASE_URL` comes from the environment or `.env`; never commit that file.

- Passwords are stored as scrypt hashes, session tokens as SHA-256. The session is an HttpOnly cookie that lasts 30 days.
- Every cash change is a row in `ledger`; match rewards carry a unique reference, so a retry never pays twice.
- Login is limited to 8 wrong passwords per name and address in 10 minutes, sign-up to 10 accounts per address per hour. Requests sent at the same time count too. Names that imitate staff (`x0tiss`, `Admin_1`) are refused.
- Before accounts existed, cash and items were tied to the browser and kept in `data/dark-avenger.db`. That file is now read-only: the first account made or logged in from such a browser receives the old cash and items once.

Friends are added by username and must accept. Friends see each other's online status and match record per mode (tables `friend` and `played`). Only online matches played to the end count.

`/xotiss-admin` shows player counts (total, online, in a match, new, banned), and lets an admin search players, set their cash, see their cash history, and ban or unban them. A ban ends all sessions and removes the player from a running match at once. Names in `ADMIN_NAMES` (default `xotiss`) cannot be registered from the game. `npm run admin -- <name>` creates an admin, or promotes an existing account and optionally changes its password.

| File | Contents |
| --- | --- |
| `src/game.js` | Rules, combat, orbs, score. No rendering, runs in Node |
| `src/gear.js` | 85 items, 17 sets (3 only for Berserker, 4 only for Archer, 4 only for Mage), bonuses, prices and stat math |
| `src/classes.js`, `src/arms.js` | Class stats and skills; class weapons, hair and robes |
| `src/skins.js`, `src/shapes.js` | The look of each item; shape helpers |
| `src/model.js`, `src/anim.js` | Characters and animation for all classes |
| `src/inventory.js` | Shop and Inventory screens, item icons |
| `src/bot.js` | Bot behaviour and difficulty |
| `src/raid.js` | Boss Raid rules, boss stats and skills, boss and ally bots |
| `src/skinned.js`, `src/assets/` | Textured bodies and swords for the five Assassins shop sets; Basic stays plain. The downloaded hands are dropped and replaced by sculpted fists and cuffs (`fistsOn`, `cuffs` in `src/ranger.js`). `SLIDE` in `src/skinned.js` places each sword's handle in the fist. Sources and license: `assets/assassin/SOURCE.md`, processing: `tools/bake/` |
| `src/mage.js` | Mage: sculpted hands (right grips the staff, left stays open), pleated skirt for every set, spell book, the plain Basic set, and her four own sets with their staffs. Body, face, and hair reuse the Archer's sculpts in `src/ranger.js` |
| `src/boss.js`, `src/icearena.js` | Boss model; ice arena visuals |
| `src/map.js`, `src/arena.js` | Map shape and collision; arena visuals |
| `src/ranger.js`, `src/bow.js` | The Archer's body, face, hair and own sets; bow string and nocked arrows |
| `src/lod.js` | Lighter versions of each character for distance, shadows and water reflections |
| `src/fall.js` | Knockdown and death: the fall sequence, limp limbs, and keeping the body on the floor |
| `src/pit.js`, `src/pitarena.js`, `src/chase.js` | 3v3 map shape and collision; its visuals; the chase camera of every mode |
| `src/solid.js` | Collision, floors and bot paths, built from any map's list of solids |
| `src/proto.js`, `src/net.js` | Message format; connection, prediction, interpolation |
| `src/shade.js`, `src/textures.js` | Weathering, sand and cloth shaders; textures made in code |
| `src/fx.js`, `src/post.js` | Slash effects, particles; ambient occlusion, volumetric light, motion blur, reflections, bloom |
| `src/dungeon.js`, `src/rock.js` | The home screen hall; chipped stone shapes and stone textures baked on the GPU |
| `src/audio.js` | Sound playback: position, echo, ambience, music that follows the fight |
| `src/synth.js`, `src/synthwork.js` | Every sound effect and ambience, computed in a worker; class attack sounds are recordings where the owner supplied them |
| `src/feel.js` | Attack feel for Berserker, Archer and Mage: sound timing per move, hit sound per class, screen shake and hit pause strength |
| `src/assets/sfx/` | Recorded sounds for all four classes (swings, voices, bow, spells, hits, Assassin footsteps and dash), supplied by the owner; built into the page |
| `public/music/` | The three songs: `lobby.mp3` (home), `deathmatch.mp3`, `pvp.mp3` (3v3 and Boss Raid). Served by `server/music.js`. Check the effects: `node tools/sound/check.mjs` |
| `src/hud.js`, `src/main.js` | HUD, input, loading screen (`enter`, `fly`) and loop |
| `server/store.js`, `server/db.js` | Accounts, sessions, items and cash history; the Postgres connection |
| `server/api.js`, `server/password.js` | Login, shop and admin API, rate limits; password hashing |
| `server/admin.html`, `server/admin.mjs` | The `/xotiss-admin` page; the command that creates admins |
| `server/legacy.js` | Reads accounts from before login existed |
| `server/` | Rooms, 60 ticks/s, 30 broadcasts/s, reconnect |

Archer and Mage target lock: the screen picks the enemy nearest the middle of the view (`lockOn` in `src/chase.js`), the server checks it (`locked` in `src/game.js`), and the center shot bends toward it (`home` in `src/raid.js`). Range: `lock` in `src/classes.js`.

Match length: `MATCH` and `ROUND_TIME` (one 3v3 round) in `src/game.js`, `RAID_TIME` in `src/raid.js`. Boss health and damage: `BOSS`, `HP`, `ATK` in `src/raid.js`. Attack damage and timing: `ACT` in `src/game.js` and `CLASS_ACT` in `src/classes.js`. Bounty threshold, double-kill time and revive: the constants at the top of `src/game.js`.

## Music credits

- Home: "Now We Ride" by Alexander Nakarada
- Deathmatch: "Thunder Unison" by Keys of Moon
- 3v3 and Boss Raid: "Into The Wilds" by Scott Buckley (www.scottbuckley.com.au)
