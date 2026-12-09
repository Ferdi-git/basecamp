/* Web app: a new account starts almost empty, with one skill to rename or replace (Settings, Routes, Import from Claude).
   The artifact's routes (data/routes/*.js) are Ferdi's own and are not part of the web app. */
DEFAULT_SKILLS.push({
  id: 'first',
  name: 'My first skill',
  col: '#7d86ff',
  theme: 'dawndark',
  icon: '',
  summit: 'Your big goal: set it in Settings, Routes',
  about: '',
  camps: [
    { id: 'goal', n: 'Choose your summit', w: 'Your skill and its big goal are named in Settings, Routes', z: 'S' },
    { id: 'route', n: 'Build your route', w: 'Settings, Routes, Import from Claude: your real camps replace these', z: 'S' },
    { id: 'first', n: 'First milestone', w: 'A first small project you can show', z: 'M', ms: 1, stg: 'Getting started' },
  ],
});
