import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { closeDatabasePool, getDatabasePool } from '../config/database.js'
import { hashPassword } from '../services/passwordService.js'
import { readingTimeMinutes } from '../services/postService.js'

const seedAuthor = {
  username: 'snapblog_demo_author',
  displayName: 'SnapBlog Demo Author',
  email: 'demo.author@example.com',
}

const demoPosts = [
  {
    title: 'The quiet tools reshaping deep work',
    excerpt: 'A field guide to software and rituals that help attention survive a noisy digital day.',
    content: 'Deep work is rarely about one dramatic change. It grows from clear boundaries, deliberate tools, and a little quiet in the day.\n\nA useful tool reduces decisions instead of adding another system to maintain. One fictional studio chose a plain text workspace, a shared clock, and a rule to keep messages closed until lunch.\n\nThe result was not constant concentration. It was a gentler rhythm: focused sessions, clear pauses, and enough attention left for the rest of the day.',
    category: 'Technology',
    featured: true,
  },
  {
    title: 'Designing for slower reading',
    excerpt: 'Thoughtful layouts create rhythm, patience, and room to stay with an idea.',
    content: 'Good editorial design does not demand attention. It prepares the page, establishes a rhythm, and lets the reader decide where to linger.\n\nTypography, spacing, and line length work best when they feel almost unnoticed. A comfortable measure gives the eye a resting place while a steady vertical rhythm turns separate ideas into a continuous argument.\n\nThe goal is not to slow every reader equally. It is to remove friction so a person can choose to spend more time with a story.',
    category: 'Design',
    featured: true,
  },
  {
    title: 'Rituals before the first light',
    excerpt: 'Morning routines are more useful when they leave space for rest and spontaneity.',
    content: 'A ritual is not a perfect schedule. It is a familiar starting point, repeated often enough to become reassuring.\n\nIn a fictional coastal home, the morning begins with a short walk, a warm drink, and ten minutes away from a screen. The order matters less than the absence of urgent decisions.\n\nThe ritual remains useful because it can be shortened. On difficult days, opening a window or writing one sentence can still mark a calm beginning.',
    category: 'Lifestyle',
    featured: true,
  },
  {
    title: 'Small galleries, big ideas',
    excerpt: 'Independent spaces make room for new artists and neighborhood conversations.',
    content: 'Small galleries can become meeting rooms for emerging artists and curious visitors. Their scale makes experimentation possible and turns looking at art into a shared conversation.\n\nWithout the pressure of a major exhibition, curators can take chances on unfamiliar work and invite audiences into the process. A small room changes the pace: viewers stay longer, ask better questions, and notice details.\n\nThese spaces also become informal archives of a neighborhood, recording which ideas feel urgent and who is ready to discuss them.',
    category: 'Culture',
    featured: false,
  },
  {
    title: 'A week designed for energy',
    excerpt: 'Protecting difficult hours can beat filling every hour with another task.',
    content: 'Energy has a shape across the week. Matching demanding work to attentive periods and leaving softer spaces around it can make a schedule more humane without making it less ambitious.\n\nOne fictional team stopped planning every day as if focus would arrive at the same time. Meetings moved to transition periods, while writing and analysis stayed close to the strongest hours.\n\nThe goal was to direct effort where it could matter and let recovery happen before exhaustion became the only signal.',
    category: 'Productivity',
    featured: false,
  },
  {
    title: 'The humane future of notifications',
    excerpt: 'Treating interruption as a design decision can make digital tools kinder.',
    content: 'Notifications can be useful without being constant. A more humane approach considers timing, context, urgency, and the emotional cost of pulling someone away from the present.\n\nAn interruption is a request to change roles, abandon a task, and decide whether the new message matters more than the work already in progress.\n\nBetter systems can batch low-priority updates, respect quiet hours, and explain why each alert exists. Sometimes the most humane notification is the one never sent.',
    category: 'Technology',
    featured: false,
  },
  {
    title: 'Typography that feels at home',
    excerpt: 'Type choices can make a digital space feel familiar, local, and clear.',
    content: 'Typography carries context before a reader notices a word. Scale, proportion, and restraint can make an interface feel familiar, local, or distinctly its own.\n\nA useful test is to remove labels from a fictional interface. If the hierarchy still shows what leads and what supports, the type system is doing real work.\n\nThe final choice should fit the language and subject rather than simply follow fashion.',
    category: 'Design',
    featured: false,
  },
  {
    title: 'Objects worth living with',
    excerpt: 'Everyday objects grow meaningful through dependable use and thoughtful repair.',
    content: 'The most enduring objects often ask for no attention. They earn affection through repetition: a dependable cup, a repaired chair, or a notebook softened by years of thought.\n\nThis kind of usefulness depends on honest materials, easy repair, and a form that becomes familiar rather than invisible.\n\nLiving with fewer objects can mean knowing more about them. Each item carries a history of use, and maintenance becomes a small practice of care.',
    category: 'Lifestyle',
    featured: false,
  },
  {
    title: 'Archives of the everyday',
    excerpt: 'Personal collections preserve ordinary moments that formal records miss.',
    content: 'An archive can begin with a train ticket or a handwritten grocery list. Over time, these modest traces create a portrait of a life no formal record could contain.\n\nPersonal collections resist grand narratives. Their value comes from contradictions: a hurried note beside a careful sketch, or an ordinary photograph marked by a name that later changed.\n\nA consistent box, folder, or digital structure can help meaning emerge gradually without flattening the individual pieces.',
    category: 'Culture',
    featured: false,
  },
  {
    title: 'Making room for unscheduled work',
    excerpt: 'Open calendar space helps teams respond thoughtfully to changing priorities.',
    content: 'A useful plan leaves room for information that has not arrived yet. Protected unscheduled time allows teams to respond thoughtfully instead of turning every interruption into a crisis.\n\nUnscheduled work is a reserve for unresolved questions, creative overlap, or a task that needs more attention than expected.\n\nTeams that defend this space can distinguish a real priority from a false emergency. The result is structure with enough flexibility to remain useful.',
    category: 'Productivity',
    featured: false,
  },
  {
    title: 'The shape of a useful break',
    excerpt: 'A short pause can restore attention when it is different from the work around it.',
    content: 'A useful break changes the kind of attention a person is using. Stepping outside, stretching, or making tea offers a different rhythm from scrolling through more notifications.\n\nA fictional research group tried brief shared pauses between difficult sessions. No single routine fit everyone, but making room for a pause made it easier to return with a clearer question.\n\nRest is not a reward for finishing everything. It is one of the conditions that helps thoughtful work continue.',
    category: 'Productivity',
    featured: false,
  },
  {
    title: 'When a neighborhood tells its story',
    excerpt: 'Local memories become richer when many small perspectives share the page.',
    content: 'A neighborhood is not a single story. It is a collection of routes, routines, memories, and changing points of view.\n\nA fictional community archive invited residents to contribute short observations: a familiar shop sign, a quiet corner, or the sound of a market opening. Together, the details made a portrait more layered than any official guide.\n\nListening across generations can preserve a sense of place while leaving room for the next chapter.',
    category: 'Culture',
    featured: false,
  },
]

async function runSeed() {
  let connection
  let lockAcquired = false

  try {
    const pool = getDatabasePool()
    connection = await pool.getConnection()
    const [lockRows] = await connection.execute("SELECT GET_LOCK('snapblog_demo_seed', 10) AS acquired")
    lockAcquired = lockRows[0]?.acquired === 1
    if (!lockAcquired) throw new Error('Could not acquire the demo seed lock.')

    const [countRows] = await connection.execute('SELECT COUNT(*) AS total FROM posts')
    if (Number(countRows[0].total) > 0) {
      console.log('Demo seed skipped because posts already exist.')
      return
    }

    await connection.beginTransaction()
    const [existingUsers] = await connection.execute(
      'SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1',
      [seedAuthor.username, seedAuthor.email],
    )

    let userId = existingUsers[0]?.id
    if (!userId) {
      const generatedPassword = randomBytes(48).toString('base64url')
      const passwordHash = await hashPassword(generatedPassword)
      userId = randomUUID()
      await connection.execute(
        'INSERT INTO users (id, username, display_name, email, password_hash) VALUES (?, ?, ?, ?, ?)',
        [userId, seedAuthor.username, seedAuthor.displayName, seedAuthor.email, passwordHash],
      )
    }

    for (const post of demoPosts) {
      await connection.execute(
        `INSERT INTO posts
          (id, user_id, title, excerpt, content, category, image_key, reading_time, featured, status)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, 'published')`,
        [
          randomUUID(),
          userId,
          post.title,
          post.excerpt,
          post.content,
          post.category,
          readingTimeMinutes(post.content),
          post.featured,
        ],
      )
    }

    await connection.commit()
    console.log(`Inserted ${demoPosts.length} published demo posts.`)
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {})
    console.error('Demo seed failed. Check database configuration, schema migration and database privileges.')
    process.exitCode = 1
  } finally {
    if (connection && lockAcquired) {
      await connection.execute("SELECT RELEASE_LOCK('snapblog_demo_seed')").catch(() => {})
    }
    connection?.release()
    await closeDatabasePool().catch(() => {})
  }
}

runSeed()
