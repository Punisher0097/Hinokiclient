// NODE_PATH with litesvm and @solana/kit: node run.mjs <program>.so
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/x.js');
const { LiteSVM, ComputeBudget } = require('litesvm'); const kit = require('@solana/kit');
let svm = new LiteSVM();
const budget = new ComputeBudget(); budget.computeUnitLimit = 100_000_000n;
svm = svm.withComputeBudget(budget).withLogBytesLimit(undefined);
const [payer, program] = await Promise.all([kit.generateKeyPairSigner(), kit.generateKeyPairSigner()]);
svm.airdrop(payer.address, kit.lamports(1_000_000_000n));
svm.addProgramFromFile(program.address, process.argv[2]);
const message = kit.pipe(kit.createTransactionMessage({ version: 0 }),
  (m) => kit.setTransactionMessageFeePayerSigner(payer, m),
  (m) => svm.setTransactionMessageLifetimeUsingLatestBlockhash(m),
  (m) => kit.appendTransactionMessageInstruction({ programAddress: program.address }, m));
const result = svm.sendTransaction(await kit.signTransactionMessageWithSigners(message));
const logs = (result.logs ? result.logs() : result.meta().logs());
if (result.err) console.log('FAILED', String(result.err()));
const left = (l) => +/(\d+) units remaining/.exec(l)?.[1];
let empty = 0;
for (let i = 0; i < logs.length; i++) {
  if (!logs[i].startsWith('Program log: ')) continue;
  const name = logs[i].slice(13), per = (left(logs[i + 1]) - left(logs[i + 2])) / 100;
  if (name === 'empty loop') empty = per;
  console.log(name.padEnd(42), (per - (name === 'empty loop' ? 0 : empty)).toFixed(1), 'CU each');
}
