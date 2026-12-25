const express = require('express');
const Joi = require('joi');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { parsePaginationParams, buildPaginationResponse } = require('../middleware/pagination');
const caseService = require('../services/caseService');
const supabase = require('../config/supabase');
const methods = require('../services/methods');
const ahpService = require('../services/ahpService');
const cacheService = require('../services/cacheService');
const { auditLog } = require('../services/auditService');
const { AppError } = require('../errors/AppErrors');

const router = express.Router();

// Free-form per-method config; ISM requires the contextual relation statement.
const methodConfigSchema = Joi.object({
  contextual_relation: Joi.string().trim().min(1).max(200),
}).unknown(true);
const isIsm = Joi.valid('ISM');

const createCaseSchema = Joi.object({
  name: Joi.string().required(),
  description: Joi.string().allow(''),
  objective: Joi.string().allow(''),
  method: methods.methodSchema.required(),
  method_config: Joi.when('method', {
    is: isIsm,
    then: methodConfigSchema.keys({ contextual_relation: Joi.required() }).required(),
    otherwise: methodConfigSchema.optional(),
  }),
  deadline: Joi.string().required(), // Accept as string since frontend sends string
  goal: Joi.object({ name: Joi.string().required() }).optional(),
  criteria: Joi.array().items(
    Joi.object({
      id: Joi.string().required(),
      name: Joi.string().required(),
      desc: Joi.string().allow('').optional(),
      description: Joi.string().allow('').optional(),
      subs: Joi.array().optional(),
    })
  ).optional(),
  alternatives: Joi.array().items(
    Joi.object({
      id: Joi.string().required(),
      name: Joi.string().required(),
    })
  ).optional(),
  experts: Joi.array().items(
    Joi.object({
      email: Joi.string().email({ tlds: { allow: false } }).required(),
      weight: Joi.number().positive().max(10).optional(),
      name: Joi.string().max(200).optional(),
      role: Joi.string().max(100).optional(),
      institution: Joi.string().max(200).optional(),
    })
  ).optional(),
  dependencies: Joi.array().items(
    Joi.object({
      from: Joi.string().required(),
      to: Joi.string().required(),
    })
  ).optional(),
}).unknown(true);

const requestMeta = (req) => ({ ip: req.ip, ua: req.get('User-Agent') });

router.post('/', authenticate, validate(createCaseSchema), asyncHandler(async (req, res) => {
  const caseRecord = await caseService.createCase(req.user.id, req.validatedBody);
  res.status(201).json({
    success: true,
    data: caseRecord,
  });
}));

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { limit, offset } = parsePaginationParams(req.query);
  const filters = {
    status: req.query.status,
    method: req.query.method,
    search: req.query.search,
  };

  // Get total count (must match getCases filters, incl. soft-delete)
  let query = supabase.from('cases').select('id', { count: 'exact', head: true });
  query = query.eq('creator_id', req.user.id).is('deleted_at', null);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.method) query = query.in('method', methods.storedValues(filters.method));

  const { count: total } = await query;

  // Get paginated results
  const cases = await caseService.getCases(req.user.id, filters, limit, offset);

  res.json({
    success: true,
    ...buildPaginationResponse(cases, total || 0, limit, offset),
  });
}));

router.get('/:caseId', authenticate, asyncHandler(async (req, res) => {
  const caseRecord = await caseService.getCaseById(req.params.caseId, req.user.id);
  res.json({
    success: true,
    data: caseRecord,
  });
}));

const updateCaseSchema = Joi.object({
  name: Joi.string().max(300).optional(),
  description: Joi.string().allow('').max(5000).optional(),
  objective: Joi.string().allow('').max(5000).optional(),
  method: methods.methodSchema.optional(),
  // Switching to ISM must bring its contextual relation along; other updates
  // may omit method_config (the stored one is kept).
  method_config: Joi.when('method', {
    is: isIsm,
    then: methodConfigSchema.keys({ contextual_relation: Joi.required() }).required(),
    otherwise: methodConfigSchema.optional(),
  }),
  deadline: Joi.string().optional(),
  goal: Joi.object({ name: Joi.string().required() }).optional(),
  criteria: Joi.array().items(
    Joi.object({
      id: Joi.string().required(),
      name: Joi.string().required(),
      desc: Joi.string().allow('').optional(),
      description: Joi.string().allow('').optional(),
      subs: Joi.array().optional(),
    })
  ).optional(),
  alternatives: Joi.array().items(
    Joi.object({
      id: Joi.string().required(),
      name: Joi.string().required(),
    })
  ).optional(),
  experts: Joi.array().items(
    Joi.object({
      email: Joi.string().email({ tlds: { allow: false } }).required(),
      weight: Joi.number().positive().max(10).optional(),
      name: Joi.string().max(200).optional(),
      role: Joi.string().max(100).optional(),
      institution: Joi.string().max(200).optional(),
    })
  ).optional(),
  dependencies: Joi.array().items(
    Joi.object({
      from: Joi.string().required(),
      to: Joi.string().required(),
    })
  ).optional(),
}).unknown(true);

router.put('/:caseId', authenticate, validate(updateCaseSchema), asyncHandler(async (req, res) => {
  const result = await caseService.updateCase(req.params.caseId, req.user.id, req.validatedBody, requestMeta(req));
  res.json({
    success: true,
    data: result.data,
    invited: result.invited,
    failed: result.failed,
  });
}));

router.post('/publish', authenticate, validate(createCaseSchema), asyncHandler(async (req, res) => {
  // Create case and publish in one step (createCase returns { data, invited, failed })
  const created = await caseService.createCase(req.user.id, req.validatedBody);
  const publishedCase = await caseService.publishCase(created.data.id, req.user.id, requestMeta(req));

  res.status(201).json({
    success: true,
    message: 'Case published successfully',
    data: publishedCase,
    invited: created.invited,
    failed: created.failed,
  });
}));

router.post('/:caseId/publish', authenticate, asyncHandler(async (req, res) => {
  const caseRecord = await caseService.publishCase(req.params.caseId, req.user.id, requestMeta(req));
  res.json({
    success: true,
    message: 'Case published successfully',
    data: caseRecord,
  });
}));

router.delete('/:caseId', authenticate, asyncHandler(async (req, res) => {
  const result = await caseService.softDeleteCase(req.params.caseId, req.user.id, requestMeta(req));
  res.json({ success: true, ...result });
}));

router.post('/:caseId/restore', authenticate, asyncHandler(async (req, res) => {
  const result = await caseService.restoreCase(req.params.caseId, req.user.id, requestMeta(req));
  res.json({ success: true, ...result });
}));

const facilitatorSchema = Joi.object({
  judgmentsByLevel: Joi.array().items(Joi.object({
    levelId: Joi.string().required(),
    matrix: Joi.any().required(),
    matrixOrder: Joi.array().items(Joi.string()).allow(null).optional(),
  })).min(1).required(),
  collectionMethod: Joi.string().valid('interview', 'paper_form', 'fgd', 'excel_import').default('interview'),
  notes: Joi.string().allow('', null).max(2000).optional(),
  submit: Joi.boolean().default(true),
});

// Facilitator / Proxy Entry: allows the case creator to enter judgments collected
// offline (paper questionnaire, interview, FGD, or Excel import) on behalf of an expert
// with explicit provenance tracking and audit trail.
router.post('/:caseId/experts/:expertId/facilitator-judgments', authenticate, validate(facilitatorSchema), asyncHandler(async (req, res) => {
  const { caseId, expertId } = req.params;
  const access = await caseService.assertCaseAccess(caseId, req.user.id);
  if (access.role !== 'creator') {
    throw new AppError('Only the case creator can enter facilitator judgments', 403, 'FORBIDDEN');
  }
  const { judgmentsByLevel, collectionMethod, notes, submit } = req.validatedBody;
  const now = new Date().toISOString();

  const crs = [];
  for (const lv of judgmentsByLevel) {
    const { error: upsertErr } = await supabase
      .from('judgments')
      .upsert({
        case_id: caseId,
        expert_id: expertId,
        level_id: lv.levelId,
        level_label: lv.levelId,
        matrix: lv.matrix,
        matrix_order: lv.matrixOrder || null,
        notes: notes || null,
        submitted: Boolean(submit),
        saved_at: now,
      }, { onConflict: 'case_id,expert_id,level_id' });
    if (upsertErr) throw upsertErr;

    if (Array.isArray(lv.matrix) && lv.matrix.length >= 2 && Array.isArray(lv.matrix[0])) {
      const crisp = lv.matrix.map(r => r.map(v => (Array.isArray(v) ? v[1] : Number(v) || 1)));
      const { CR, weights } = ahpService.calculateCR(crisp);
      crs.push(CR);
      await supabase
        .from('consistency_ratios')
        .upsert({
          case_id: caseId,
          expert_id: expertId,
          level_id: lv.levelId,
          level_label: lv.levelId,
          cr: Number(CR.toFixed(6)),
          weights,
          calculated_at: now,
        }, { onConflict: 'case_id,expert_id,level_id' });
    }
  }

  const avgCr = crs.length ? Number((crs.reduce((a, b) => a + b, 0) / crs.length).toFixed(6)) : null;
  const updatePayload = {
    status: submit ? 'completed' : 'in_progress',
    cr: avgCr,
    completed_at: submit ? now : null,
    updated_at: now,
    entry_mode: 'facilitator_entered',
    collection_method: collectionMethod,
    entered_by: req.user.id,
    facilitator_notes: notes || null,
  };
  const { error: ceErr } = await supabase
    .from('case_experts')
    .update(updatePayload)
    .eq('case_id', caseId)
    .eq('expert_id', expertId);
  // Backward-compatible fallback if migration 2025100109 has not been applied yet
  if (ceErr) {
    await supabase
      .from('case_experts')
      .update({ status: submit ? 'completed' : 'in_progress', cr: avgCr, completed_at: submit ? now : null, updated_at: now })
      .eq('case_id', caseId)
      .eq('expert_id', expertId);
  }

  try { await cacheService.invalidateCase(caseId); } catch (_) {}
  const meta = requestMeta(req);
  await auditLog(
    req.user.id,
    'FACILITATOR_ENTRY',
    'case_experts',
    caseId,
    `Facilitator entered ${judgmentsByLevel.length} level(s) for expert ${expertId} via ${collectionMethod}`,
    { expert_id: expertId, collection_method: collectionMethod, levels: judgmentsByLevel.length, submitted: Boolean(submit) },
    meta.ip,
    meta.ua
  );

  res.json({ success: true, data: { levelsSaved: judgmentsByLevel.length, avgCr, entryMode: 'facilitator_entered', collectionMethod } });
}));

module.exports = router;
