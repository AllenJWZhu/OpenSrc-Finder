# OpenSrc-Finder 🚀

A simple GitHub Pages site that showcases trending open source projects looking for contributors.

## Features

- **Trending Projects**: Fetches 150+ trending open source projects from GitHub API
- **Language Filtering**: Filter projects by programming language
- **Multi-Language Support**: Shows top 3 languages with percentages and difficulty weighting
- **Advanced Filtering**: Filter by time, good first issues, topics, and star growth rate
- **Project Cards**: Beautiful display of project information including stars, forks, topics, and languages
- **Star Trend Visualization**: Charts showing project growth over time
- **Responsive Design**: Works on desktop and mobile devices
- **GitHub Integration**: Direct links to project repositories
- **Smart Caching**: Daily updates to prevent API rate limiting
- **Advanced Data Gathering**: Separate data gathering system to handle rate limits efficiently

## How to Use

1. Visit the site to see trending open source projects
2. Use the language filter to find projects in your preferred language
3. Click on any project to visit its GitHub repository
4. Look for projects with good first issues or contribution guidelines

## Contributing

This is a simple static site, but you can contribute by:

- Adding more trending projects to the list
- Improving the design and styling
- Adding new filtering options
- Suggesting new features

## Local Development

1. Clone this repository
2. Open `index.html` in your browser
3. Make changes and refresh to see updates

## Deployment

This site is designed to work with GitHub Pages. Simply push your changes to the main branch and GitHub Pages will automatically deploy your site.

## Data Gathering System

For advanced users who want to refresh project data without hitting GitHub API rate limits:

1. **Web Interface**: Open `data-gatherer.html` in your browser
2. **Start Gathering**: Click "Start Data Gathering" to begin the process
3. **Automatic Execution**: The system runs 3 times with 30-minute intervals
4. **Integration**: Gathered data automatically integrates with the main site

See `DATA_GATHERING_README.md` for detailed documentation.

## License

MIT License - feel free to use this code for your own projects!