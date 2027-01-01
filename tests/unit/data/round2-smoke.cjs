// Three real open edit forms, sharing one browser profile and real storage events.
const assert = require('node:assert/strict'), fs = require('node:fs');
const { chromium } = require('playwright');
(async()=>{
  const port=Number(process.env.D1_TEST_PORT);assert(port>0&&(port<8000||port>8999));
  const {preview}=await import('vite'),server=await preview({configFile:false,base:'/guru/',preview:{host:'127.0.0.1',port,strictPort:true,open:false}});
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:'msedge'});
    const context=await browser.newContext({timezoneId:'UTC'}), raw=JSON.parse(fs.readFileSync('tests/unit/data/fixtures/v1-small.json','utf8'));
    const id=raw.people[0].id;raw.people[0].name=' Ari Example ';raw.people[0].title=' Analyst ';raw.people[0].manual=[' Old words '];
    await context.addInitScript(data=>{if(!localStorage.getItem('guru.data.v2'))localStorage.setItem('guru.data.v1',JSON.stringify(data));localStorage.setItem('guru.beta',JSON.stringify({unlocked:true,onboarded:true}));},raw);
    const pages=[];
    for(let i=0;i<3;i++){
      const page=await context.newPage();pages.push(page);await page.goto(`http://127.0.0.1:${port}/guru/#/people/${id}`);
      await page.getByRole('button',{name:'Edit',exact:true}).click();await page.locator('#e-name').waitFor();
    }
    await pages[0].locator('#e-org').fill('New organisation');
    await pages[1].locator('#e-name').fill('New name');
    await pages[2].locator('#e-title').fill('New title');
    for(const i of [1,2,0]){await pages[i].getByRole('button',{name:'Save',exact:true}).click();await pages[i].locator('#e-name').waitFor({state:'detached'});}
    const saved=await pages[0].evaluate(id=>JSON.parse(localStorage.getItem('guru.data.v2')).people.find(p=>p.id===id),id);
    assert.equal(saved.name,'New name');assert.equal(saved.title,'New title');assert.equal(saved.org,'New organisation');assert.deepEqual(saved.manual,[' Old words ']);
    console.log(JSON.stringify({workflow:'three open person forms preserve each edit and untouched text',result:'pass'}));
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
