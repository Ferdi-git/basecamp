/* ---------- Default roadmaps (from the four skill chats, Dec 2026) and climb constants ----------
   Skill: {id, name, col: '#rrggbb', theme: a key of THEMES, icon: a key of ICONS or '42', summit, about, notes?,
           camps: [Camp...] in climbing order, steps?: {campId: [Step...]}}
   Camp:  {id, n: name, w: done when, z: size S|M|L, ms: 1 if a big milestone (closes a stage, puts an obstacle),
           stg: the stage's name (on milestones), gate: 1 to lock a milestone until its stage is done (42),
           d0: N if done before Basecamp (N = the SEED it came in, see logic/roadmap.js)}
   Step:  a string (to do) or {t, d:1} (already done).
   Camp ids are saved in progress: renaming an id loses its progress (add the old name to OLD_CAMPS for the log).
   The page never saves these on load: they are only the starting point. */
const DEFAULT_SKILLS = []; /* each file in data/routes/ adds one skill, in the order of the build manifest */
/* names of camps that are no longer on a route, so old climb log entries still read well */
const OLD_CAMPS = {
  '42~minitalk': 'minitalk or pipex',
  '42~mlx': 'so_long, FdF or fract-ol',
  '42~philo': 'Philosophers',
  '42~minishell': 'minishell',
  '42~cub3d': 'cub3D or miniRT',
  '42~cpp1': 'CPP 00 to 04',
  '42~webserv': 'webserv or ft_irc',
  '42~cpp2': 'CPP 05 to 09',
  '42~m0': 'Milestone 0: Libft',
  '42~m1': 'Milestone 1',
};
const SIZE_M = { S: 50, M: 150, L: 300 },
  MS_BONUS = 25,
  SESSION_M = 10;
const ZN = ['Forest', 'Cliffs', 'Glacier', 'Storm ridge', 'Summit ridge'];
const ZS = ['Forest', 'Cliffs', 'Glacier', 'Storm', 'Ridge'];
const OBN = ['Fallen tree', 'Rockfall', 'Crevasse', 'Ice wall', 'Cornice'];
const ZD = [
  'Mist hangs in the pines. Easy ground to find your rhythm.',
  'Bare rock and warm dusty light. The climb gets steeper.',
  'Blue ice and falling snow. Every step needs care.',
  'Wind and storm clouds. Only steady work gets through.',
  'Thin clear air above a sea of clouds. The top is in sight.',
];
const THEMES = {
  dawn: 'Dawn',
  dawndark: 'Dawn dark',
  alpine: 'Alpine',
  canyon: 'Canyon sunset',
  aurora: 'Aurora',
  ocean: 'Deep ocean',
  forest: 'Pine forest',
  desert: 'Desert noon',
  sakura: 'Cherry blossom',
  midnight: 'Midnight',
  volcano: 'Volcano',
};
const SKILL_COLS = ['#13b8b8', '#7d86ff', '#f5a524', '#ff6fae', '#4fc96b', '#ff7a45', '#3fa7ff', '#b26bff'];
