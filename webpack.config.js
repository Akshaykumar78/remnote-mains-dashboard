const path = require('path');
const { globSync } = require('glob');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');
const { EsbuildPlugin } = require('esbuild-loader');
const { BannerPlugin } = require('webpack');

const SANDBOX = '-sandbox';
// RemNote loads each widget as <name>.js (native) or <name>-sandbox.js (in its own frame)
const entry = Object.fromEntries(
  globSync('./src/widgets/*.{ts,tsx}').flatMap((file) => {
    const name = path.basename(file).replace(/\.tsx?$/, '');
    return [
      [name, `./${file.replace(/^\.\//, '')}`],
      [`${name}${SANDBOX}`, `./${file.replace(/^\.\//, '')}`],
    ];
  })
);

module.exports = {
  mode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
  devtool: false,
  entry,
  output: { path: path.join(__dirname, 'dist'), filename: '[name].js', publicPath: '' },
  resolve: { extensions: ['.js', '.ts', '.tsx'] },
  module: { rules: [{ test: /\.tsx?$/, loader: 'esbuild-loader', options: { target: 'es2020', jsx: 'automatic' } }] },
  performance: { hints: false },
  optimization: { minimizer: [new EsbuildPlugin({ target: 'es2020' })] },
  plugins: [
    new HtmlWebpackPlugin({
      filename: 'index.html',
      inject: false,
      templateContent: `<body></body>
<script type="text/javascript">
const widgetName = new URLSearchParams(window.location.search).get("widgetName");
if (!widgetName) document.body.textContent = "Widget ID not specified.";
const s = document.createElement('script');
s.type = "module";
s.src = widgetName + "${SANDBOX}.js";
document.body.appendChild(s);
</script>`,
    }),
    new BannerPlugin({ raw: true, banner: (f) => (f.chunk.name.includes(SANDBOX) ? '' : 'const IMPORT_META=import.meta;') }),
    new CopyPlugin({ patterns: [{ from: 'public', to: '' }, { from: 'README.md', to: '' }] }),
  ],
};
