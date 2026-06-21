const express = require('express');
const router = express.Router();
const protect = require('../middleware/authMiddleware');
const { createPlan, getHistory, getPlan, deletePlan } = require('../controllers/planController');

router.use(protect);

router.post('/', createPlan);
router.get('/history', getHistory);
router.get('/:id', getPlan);
router.delete('/:id', deletePlan);

module.exports = router;
