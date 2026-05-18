import cron from "cron";

const job = new cron.CronJob("*/14 * * * *", function () {
  // Cron job to keep server alive on free platforms like Render
  // Uses http (not https) since we're using localhost
  const http = require("http");
  
  const options = {
    hostname: "127.0.0.1",
    port: process.env.PORT || 5001,
    path: "/api/health",
    method: "GET",
    timeout: 5000,
  };

  const req = http.request(options, (res) => {
    if (res.statusCode === 200) console.log("Keep-alive ping successful");
  });

  req.on("error", (e) => console.error("Keep-alive ping failed:", e.message));
  req.on("timeout", () => {
    req.destroy();
    console.error("Keep-alive ping timed out");
  });

  req.end();
});

export default job;

// CRON JOB EXPLANATION:
// Cron jobs are scheduled tasks that run periodically at fixed intervals
// we want to send 1 GET request for every 14 minutes

// How to define a "Schedule"?
// You define a schedule using a cron expression, which consists of 5 fields representing:

//! MINUTE, HOUR, DAY OF THE MONTH, MONTH, DAY OF THE WEEK

//? EXAMPLES && EXPLANATION:
//* 14 * * * * - Every 14 minutes
//* 0 0 * * 0 - At midnight on every Sunday
//* 30 3 15 * * - At 3:30 AM, on the 15th of every month
//* 0 0 1 1 * - At midnight, on January 1st
//* 0 * * * * - Every hour
