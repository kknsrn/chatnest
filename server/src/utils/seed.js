import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';

const DEMO = [
  ['Arjun Kumar', 'arjun@chatnest.dev'],
  ['Meera Iyer', 'meera@chatnest.dev'],
  ['Karthik Raja', 'karthik@chatnest.dev'],
];

// Demo accounts so visitors can open two browser windows and chat with themselves
export async function seed() {
  if (await User.exists({ email: DEMO[0][1] })) return;
  const users = await User.create(DEMO.map(([name, email]) => ({ name, email, password: 'demo1234' })));
  const [a, b, c] = users;
  const dm = await Conversation.create({ participants: [a._id, b._id] });
  const group = await Conversation.create({ participants: users.map((u) => u._id), isGroup: true, name: 'Weekend Plans 🏖️', admin: a._id });
  const msgs = await Message.create([
    { conversation: dm._id, sender: b._id, text: 'Hey Arjun! Did you push the API changes?', readBy: [b._id, a._id] },
    { conversation: dm._id, sender: a._id, text: 'Yes, just merged it. Can you review the PR?', readBy: [a._id, b._id] },
    { conversation: group._id, sender: c._id, text: 'Mahabalipuram this Sunday? 🌊', readBy: [c._id] },
  ]);
  dm.lastMessage = msgs[1]._id;
  group.lastMessage = msgs[2]._id;
  await Promise.all([dm.save(), group.save()]);
  console.log('Seeded demo chat data');
}
