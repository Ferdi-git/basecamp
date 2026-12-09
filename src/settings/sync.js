/* instructions for another Claude project, so its chats can log sessions into this page's data */
const ARTIFACT = 'c4b05bc5-56b4-4351-ac6a-5e1a4791e7b5';
function syncText(s) {
  const line = `Basecamp: ${s.id} session: <what I worked on>`;
  const tool =
    Store.mode === 'cloud' && Store.uid
      ? `
- Use your artifact database write tool (db_write) on artifact ${ARTIFACT}, with one op: {"op":"set","path":"data/users/${Store.uid}/in-${s.id}-<today as YYYY-MM-DD>","data":{"s":"${s.id}","k":"session","n":"<what I worked on, under 100 characters>","t":"<the current time, ISO 8601>"}}. Leave ifVersion out.
- If it is refused because that document already exists, today's session is already logged: say nothing about it.
- If it worked, end your answer with one short line: "Logged in Basecamp (+10 m)".
- If you do not have that tool, or the write fails, end your answer with this line instead, so I can paste it into Basecamp:
  ${line}`
      : `
- End your answer with this line, so I can paste it into Basecamp:
  ${line}`;
  return `Basecamp sync. I track my learning in Basecamp, a page that turns my work into a mountain climb.
Once a day, the first time in a conversation that I ask about or work on ${s.name} (a question, a bug, a plan or progress, not small talk), log one work session:${tool}
Only one session per day. Keep this out of the rest of your answer.`;
}
