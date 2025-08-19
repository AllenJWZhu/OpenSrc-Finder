# Data Gathering System for Open Source Finder

## Overview

This system addresses GitHub API rate limiting by implementing a separate data gathering process that runs multiple times with intervals before midnight. It's designed to gather comprehensive project data without hitting rate limits.

## How It Works

### 1. **Distributed Data Gathering**
- **3 separate runs** with 30-minute intervals
- Each run handles a subset of search queries
- Distributes the API load to avoid rate limiting

### 2. **Search Query Distribution**
The system distributes these search queries across the 3 runs:
- **Run 1**: C++, C, Rust
- **Run 2**: Go, Python, TypeScript  
- **Run 3**: JavaScript, Java, Kotlin, Swift

### 3. **Data Processing**
- Fetches up to 3 pages per query (150 projects per query)
- Processes language data for each repository
- Checks for "good first issue" labels
- Combines and deduplicates results

## Files

### `data-gatherer.js`
The core data gathering class that handles:
- API calls to GitHub
- Rate limit monitoring
- Data processing and storage
- Automatic scheduling

### `data-gatherer.html`
A web interface to:
- Start/stop the gathering process
- Monitor progress and logs
- Check data status

## Usage

### Option 1: Web Interface (Recommended)
1. Open `data-gatherer.html` in your browser
2. Click "🚀 Start Data Gathering"
3. Monitor progress in the logs
4. The process will automatically run 3 times with 30-minute intervals

### Option 2: Console/Programmatic
```javascript
// Create gatherer instance
const gatherer = new DataGatherer();

// Start the process
gatherer.run();
```

### Option 3: Node.js
```bash
node data-gatherer.js
```

## When to Use

- **Daily updates**: Run once per day to refresh project data
- **Rate limit issues**: When the main site hits API limits
- **Data refresh**: When you want completely fresh project data

## What Happens

1. **Run 1** (Immediate): Fetches C++, C, and Rust projects
2. **Run 2** (30 min later): Fetches Go, Python, and TypeScript projects  
3. **Run 3** (60 min later): Fetches JavaScript, Java, Kotlin, and Swift projects
4. **Finalization**: Combines all data, removes duplicates, and saves for the main site

## Data Storage

- **Individual runs**: Stored in localStorage as `dataGatherer_run_X`
- **Final data**: Stored as `openSourceFinderProjects` (same key used by main site)
- **Automatic integration**: Main site automatically uses the gathered data

## Monitoring

### Console Logs
The system provides detailed logging:
- 🚀 Run start/completion
- 📊 Rate limit status
- 🔍 Query progress
- 💾 Data saving
- 🎯 Finalization

### Status Checking
Use the "📊 Check Status" button to see:
- Current cached data
- Individual run results
- Total project count

## Rate Limit Management

- **Automatic delays**: Built-in delays between API calls
- **Rate limit detection**: Stops gracefully when limits are hit
- **Respectful timing**: 30-minute intervals between major runs

## Customization

### Adjusting Intervals
```javascript
const gatherer = new DataGatherer();
gatherer.intervalMinutes = 60; // Change to 1 hour intervals
```

### Adding Search Queries
```javascript
gatherer.searchQueries.push('stars:>1000 language:scala');
```

### Changing Run Count
```javascript
gatherer.maxRuns = 5; // Run 5 times instead of 3
```

## Troubleshooting

### Common Issues

1. **Rate limit errors**: Normal - the system handles these gracefully
2. **No data after completion**: Check localStorage for `openSourceFinderProjects`
3. **Process stops unexpectedly**: Check browser console for errors

### Debug Commands
```javascript
// Check current status
gatherer.checkRateLimit();

// Inspect gathered data
console.log(localStorage.getItem('openSourceFinderProjects'));

// Clear all data
localStorage.clear();
```

## Integration with Main Site

The main Open Source Finder site automatically:
- Detects and uses gathered data
- Migrates old data structures if needed
- Falls back to fallback data if no gathered data exists

## Best Practices

1. **Run during off-peak hours** (e.g., late evening)
2. **Don't interrupt the process** - let it complete all 3 runs
3. **Monitor the logs** to ensure successful completion
4. **Use sparingly** - only when you need fresh data

## Future Enhancements

- Database storage instead of localStorage
- Webhook notifications when complete
- Configurable search queries via UI
- Export functionality for gathered data
- Integration with GitHub Actions for automated daily runs

