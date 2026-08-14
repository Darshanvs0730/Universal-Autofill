import { JSDOM } from 'jsdom';

const dom = new JSDOM(`
<html>
  <body>
    <!-- Just to test if my assumptions about the DOM are correct -->
  </body>
</html>
`);
console.log("Empty test");
