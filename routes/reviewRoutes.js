const express = require('express');
const router = express.Router();
const protect = require('../middleware/authMiddleware');
const { createReview, getHistory, getReview, deleteReview } = require('../controllers/reviewController');
const { streamReview } = require('../controllers/reviewStreamController');

router.use(protect);

router.post('/', createReview);
router.post('/stream', streamReview);
router.get('/history', getHistory);
router.get('/:id', getReview);
router.delete('/:id', deleteReview);

module.exports = router;
