module.exports = async () => {
  await globalThis.__FAIRVIEW_PG__?.stop();
};
