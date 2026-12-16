
import express from 'express';
import { protect } from '../middlewares/auth.js';
import upload from '../middlewares/upload.js';

import {
    imageMessageController,
    textMessageController,
    visionMessageController
} from '../controllers/messageController.js';

const messageRouter = express.Router();

messageRouter.post('/text', protect, textMessageController);

messageRouter.post('/image', protect, imageMessageController);

// Image Upload and Understanding
messageRouter.post(
    '/vision',
    protect,
    upload.single('image'),
    visionMessageController
);

export default messageRouter;


