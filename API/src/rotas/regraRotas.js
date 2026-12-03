const router = require('express').Router();
const ctrl = require('../controladores/regraControlador');

router.get('/regras', ctrl.listarRegras);

module.exports = router;
