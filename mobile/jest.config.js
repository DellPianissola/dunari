module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Without a transform cache (CI), a suite's first test also compiles the React Native modules it requires.
  testTimeout: 15000,
};
