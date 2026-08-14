const { execSync } = require('child_process');
const fs = require('fs');

// Add DIRECT links to the actual application forms here!
// Do not use generic career pages.
const directUrls = [
  { name: 'Greenhouse', url: 'https://boards.greenhouse.io/openai' },
  { name: 'Lever', url: 'https://jobs.lever.co/netflix' },
  { name: 'Workday', url: 'https://careers.workday.com/en-US/careers/SearchJobs' },
  { name: 'iCIMS', url: 'https://careers-icims.icims.com/jobs' },
  { name: 'Ashby', url: 'https://jobs.ashbyhq.com/ashby' },
  { name: 'SmartRecruiters', url: 'https://careers.smartrecruiters.com' },
  { name: 'Amazon Jobs', url: 'https://www.amazon.jobs/en/jobs/2691341' }
];

const globalDataset = [];

const prompt = "Find a job posting link on this page, click on it, scroll down to the 'Apply for this Job' form. Extract all the job application fields (including EEO, Demographics, contact, and custom questions) into the requested JSON schema. Do not submit the form. IMPORTANT: For 'options', if the field is a select, radio, or checkbox, extract every single possible option text exactly as written.";

console.log('Starting Targeted ATS Scrape Campaign...\n');

for (const platform of directUrls) {
  console.log(`[${platform.name}] Spinning up TinyFish agent directly on form: ${platform.url}...`);
  try {
    const command = `tinyfish agent run --url "${platform.url}" --output-schema-file schema.json "${prompt}"`;
    
    // Execute synchronously with a 4-minute timeout.
    const output = execSync(command, { encoding: 'utf-8', stdio: 'pipe', timeout: 240000, killSignal: 'SIGKILL' });
    
    const lines = output.split('\n');
    let finalResult = null;
    
    for (const line of lines) {
      if (line.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.status === 'COMPLETED' && parsed.result && parsed.result.fields) {
            finalResult = parsed.result.fields;
            break;
          } else if (parsed.status === 'COMPLETED' && parsed.result) {
            finalResult = parsed.result; // Try raw result if .fields doesn't exist
            break;
          }
        } catch (e) {}
      }
    }
    
    if (finalResult) {
       // Since the original prompt asks for a JSON array, finalResult might be a string containing JSON or an array itself.
       let jsonStr = typeof finalResult === 'string' ? finalResult : JSON.stringify(finalResult);
       const jsonMatch = jsonStr.match(/\[\s*\{[\s\S]*\}\s*\]/);
       if (jsonMatch) {
         const parsedFields = JSON.parse(jsonMatch[0]);
         console.log(`[${platform.name}] Successfully extracted ${parsedFields.length} fields!`);
         parsedFields.forEach(f => f.platform = platform.name);
         globalDataset.push(...parsedFields);
         
         // Incremental save
         fs.writeFileSync('global_dataset.json', JSON.stringify(globalDataset, null, 2));
       } else {
         console.log(`[${platform.name}] Result did not contain a JSON array. Raw result dumped to raw_${platform.name.replace(/ /g, '_')}.json`);
         fs.writeFileSync(`raw_${platform.name.replace(/ /g, '_')}.json`, jsonStr);
       }
    } else {
       console.log(`[${platform.name}] No result found in agent output. Dumping all lines for debugging.`);
       fs.writeFileSync(`debug_${platform.name.replace(/ /g, '_')}.log`, output);
    }
    
  } catch (err) {
    console.error(`[${platform.name}] Error running agent:`, err.message);
  }
}

console.log(`\nCampaign complete! Saved ${globalDataset.length} total fields to global_dataset.json...`);
console.log(`Done.`);
