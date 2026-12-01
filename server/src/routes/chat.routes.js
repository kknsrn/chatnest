import { Router } from 'express';
import * as c from '../controllers/chat.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(protect);
router.get('/users', c.searchUsers);
router.get('/users/online', c.online);
router.get('/conversations', c.listConversations);
router.post('/conversations', validate(c.conversationSchema), c.createConversation);
router.get('/conversations/:id/messages', c.getMessages);
router.post('/conversations/:id/messages', validate(c.messageSchema), c.sendMessage);
router.post('/conversations/:id/read', c.markRead);

export default router;
