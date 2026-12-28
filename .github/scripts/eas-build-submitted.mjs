const [buildId] = process.argv.slice(2);

const response = await fetch('https://api.expo.dev/graphql', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    authorization: `Bearer ${process.env.EXPO_TOKEN}`,
  },
  body: JSON.stringify({
    query: `query ($buildId: ID!) { builds { byId(buildId: $buildId) { submissions { status } } } }`,
    variables: { buildId },
  }),
});
const body = await response.json();
const submissions = body.data?.builds?.byId?.submissions;
if (!response.ok || !Array.isArray(submissions)) {
  console.error(
    `EAS nao disse se o build ${buildId} foi enviado:`,
    JSON.stringify(body),
  );
  process.exitCode = 1;
} else {
  console.log(
    submissions.some((submission) => submission.status === 'FINISHED'),
  );
}
