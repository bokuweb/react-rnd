import common from './prod.common.mjs';

export default Object.assign({}, common, {
  output: {
    file: 'lib/index.js',
    format: 'es',
  },
});
