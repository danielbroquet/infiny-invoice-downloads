// Une facture entièrement fictive, dans l'application installée. « faire » la crée, « relire » la retrouve après une mise à jour.
import { chromium } from 'playwright-core'; import { copyFileSync, existsSync, readdirSync, readFileSync } from 'node:fs'; import { join } from 'node:path';
const wait = ms => new Promise(r => setTimeout(r, ms)), must = (ok, what) => { if (!ok) throw new Error(what); console.log(what, ': ok'); }, dossier = join(process.env.APPDATA, 'Infiny Invoice', 'Factures'), lire = () => JSON.parse(readFileSync(join(dossier, 'factures.json'), 'utf8')); let b, p;
setTimeout(() => { console.log('trop long'); process.exit(1); }, 90_000).unref();
try {
  for (let i = 0; i < 40 && !p; i++) { b ??= await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); p = b?.contexts()[0].pages().find(x => x.url().includes('/ui/')); if (!p) await wait(1000); }
  p.setDefaultTimeout(15_000); const photo = n => p.screenshot({ path: `resultat/${n}.png` });
  if (process.argv[2] === 'faire') {
    await p.waitForSelector('#m-nom:visible'); await photo('1-bienvenue');
    for (const [k, v] of Object.entries({ nom: 'Malerei Müller & Zoé', rue: 'Rue de l’Essai 12b', npa: '1950', lieu: 'Sion', iban: 'CH93 0076 2011 6238 5295 7', tva: 'CHE-123.456.788' })) await p.fill(`[data-m=${k}]`, v);
    await p.click('#m-ok'); await p.waitForSelector('#neuve:visible'); await wait(200); await p.click('#neuve'); await p.waitForSelector('#c-nom:visible');
    for (const [k, v] of Object.entries({ nom: 'Client d’essai', rue: 'Bahnhofstrasse 7', npa: '8001', lieu: 'Zürich', email: 'client@exemple.invalid' })) await p.fill(`[data-c=${k}]`, v);
    await p.fill('[data-l=quoi]', 'Peinture du salon'); await p.fill('[data-l=qte]', '18 h'); await p.fill('[data-l=prix]', '78'); await wait(1500); await photo('2-facture');
    await p.click('#f-mail'); await p.waitForSelector('[data-vue=voir]:not([hidden])'); for (let i = 0; i < 60 && !(existsSync(join(dossier, 'PDF')) && readdirSync(join(dossier, 'PDF')).length); i++) await wait(250); await wait(2500); await photo('3-prete');
    console.log('message :', await p.textContent('#avis')); must(!/did not work/.test(await p.textContent('#avis')), 'e-mail préparé ou absence signalée'); const pdf = readdirSync(join(dossier, 'PDF')); must(pdf.length === 1 && pdf[0].endsWith('.pdf'), `PDF « ${pdf[0]} »`); copyFileSync(join(dossier, 'PDF', pdf[0]), 'resultat/facture.pdf');
    must(lire().factures[0].total === 151772, 'total exact'); must(await p.evaluate(() => fetch('https://infiny.ch').then(() => false, () => true)), 'aucun accès à internet');
  } else {
    await p.waitForSelector('#liste li'); await photo('4-apres-mise-a-jour'); must(await p.locator('#liste li').count() === 1 && lire().factures.length === 1, 'facture gardée après la mise à jour'); await p.locator('.geste button').first().click(); await wait(800); must(lire().factures[0].payee, 'marquée payée');
  }
  console.log('ok'); process.exit(0);
} catch (e) { console.log('ÉCHEC', e.message.split('\n')[0]); await p?.screenshot({ path: `resultat/echec-${process.argv[2]}.png` }).catch(() => {}); process.exit(1); }
