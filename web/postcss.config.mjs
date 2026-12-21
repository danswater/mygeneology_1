// Next.js evaluates this file from a copy, so paths resolve from the project folder.
const rootDir = process.cwd();

const config = {
  plugins: {
    '@stylexjs/postcss-plugin': {
      include: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'modules/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}'],
      useCSSLayers: true,
      cwd: rootDir,
    },
  },
};

export default config;
