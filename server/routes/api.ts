import path from 'path';
import { randomUUID } from 'node:crypto';
import express from 'express';
import multer from 'multer';
import jobController from '../controllers/JobController.ts';
import systemController from '../controllers/SystemController.ts';
import config from '../config.ts';

const router = express.Router();
const allowedTypes = [...config.upload.allowedVideoTypes, ...config.upload.allowedAudioTypes];

const upload = multer({
	storage: multer.diskStorage({
		destination: config.dirs.uploads,
		filename: (_req, file, cb) => {
			// Multer decodes names as latin1, which breaks non-latin characters
			file.originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
			// Unique name: jobs for the same source file must not share (and delete) one upload
			cb(null, `${randomUUID()}${path.extname(file.originalname)}`);
		},
	}),
	limits: { fileSize: config.upload.maxFileSize },
	fileFilter: (_req, file, cb) => {
		if (allowedTypes.includes(file.mimetype)) {
			cb(null, true);
		} else {
			cb(new Error(`Недопустимый тип файла: ${file.mimetype}`));
		}
	},
}).single('video');

const handleUpload: express.RequestHandler = (req, res, next) => {
	upload(req, res, (err) => {
		if (err) {
			console.error('Multer error:', err);
			res.status(500).json({ error: 'Multer error', details: err.message });
			return;
		}
		next();
	});
};

router.post('/upload', handleUpload, jobController.upload);
router.post('/cancel', express.json(), jobController.cancel);
router.post('/delete', express.json(), jobController.delete);
router.post('/correct', express.json(), jobController.correctText);
router.get('/system-info', systemController.getSystemInfo);

export default router;
