const { ERP_PR_HEAD: head, ERP_PR_BASE: base } = process.env;
if (!head || !base) throw new Error('Pull request context required');
if (head.startsWith('feature/erp-') && base !== 'integration/erp')
  throw new Error('ERP features must target integration/erp');
if (head === 'integration/erp' && base !== 'develop')
  throw new Error('ERP integration must target develop with owner approval');
if (base === 'main' && head !== 'develop') throw new Error('Main promotion must come from develop');
console.log('ERP PR routing valid; review and merge approval remain required.');
