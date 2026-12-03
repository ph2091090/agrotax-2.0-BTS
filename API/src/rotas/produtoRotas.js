const router = require('express').Router();
const ctrl = require('../controladores/produtoControlador');
const autenticacaoAdmin = require('../middlewares/autenticacaoAdmin');

// ---- Catálogo público (site e aplicativos) ----
router.get('/produtos', ctrl.listar);
router.get('/produtos/busca', ctrl.buscarPaginado); // paginação + metadados
router.get('/produtos/categorias', ctrl.categorias);
router.get('/produtos/:id', ctrl.buscar);
router.get('/produtos/:id/precos', ctrl.historicoPrecos);

// ---- Administração (exige Authorization: Bearer <TOKEN_ADMIN>) ----
router.use('/admin/produtos', autenticacaoAdmin);
router.get('/admin/produtos', ctrl.listarAdmin);
router.get('/admin/produtos/estatisticas', ctrl.estatisticas);
router.post('/admin/produtos', ctrl.criar);
router.put('/admin/produtos/:id', ctrl.atualizar);
router.patch('/admin/produtos/:id/preco', ctrl.atualizarPreco);
router.get('/admin/produtos/:id/precos', ctrl.historicoPrecos);
router.delete('/admin/produtos/:id', ctrl.remover);

module.exports = router;
