/**
 * Data Gatherer for Open Source Finder
 * 
 * This script addresses GitHub API rate limiting by:
 * 1. Running multiple times with intervals before midnight
 * 2. Gathering data separately from the main website
 * 3. Storing results in a format that can be used by the main site
 * 
 * Usage:
 * - Run this script 3 times with intervals before midnight
 * - Each run fetches a subset of projects to avoid rate limits
 * - Results are combined and stored for the main website
 */

class DataGatherer {
    constructor() {
        this.baseUrl = 'https://api.github.com';
        this.searchQueries = [
            'stars:>1000 language:c++',
            'stars:>1000 language:c',
            'stars:>1000 language:rust',
            'stars:>1000 language:go',
            'stars:>1000 language:python',
            'stars:>1000 language:typescript',
            'stars:>1000 language:javascript',
            'stars:>1000 language:java',
            'stars:>1000 language:kotlin',
            'stars:>1000 language:swift'
        ];
        this.results = [];
        this.runCount = 0;
        this.maxRuns = 3;
        this.intervalMinutes = 30; // Run every 30 minutes
    }

    /**
     * Main execution method
     */
    async run() {
        console.log(`🚀 Starting data gathering run ${this.runCount + 1}/${this.maxRuns}`);
        console.log(`⏰ Current time: ${new Date().toISOString()}`);
        
        try {
            // Check rate limit first
            await this.checkRateLimit();
            
            // Fetch projects for this run
            await this.gatherProjects();
            
            // Save results
            await this.saveResults();
            
            console.log(`✅ Run ${this.runCount + 1} completed successfully`);
            
            // Schedule next run if needed
            if (this.runCount < this.maxRuns - 1) {
                this.scheduleNextRun();
            } else {
                console.log('🎯 All runs completed. Finalizing data...');
                await this.finalizeData();
            }
            
        } catch (error) {
            console.error(`❌ Error in run ${this.runCount + 1}:`, error);
        }
    }

    /**
     * Check current GitHub API rate limit
     */
    async checkRateLimit() {
        try {
            const response = await fetch(`${this.baseUrl}/rate_limit`);
            if (response.ok) {
                const data = await response.json();
                console.log('📊 Rate Limit Status:');
                console.log('  Core:', data.resources.core);
                console.log('  Search:', data.resources.search);
                
                // Check if we have enough requests
                if (data.resources.search.remaining < 50) {
                    console.warn('⚠️ Warning: Low search API requests remaining');
                }
            }
        } catch (error) {
            console.error('❌ Failed to check rate limit:', error);
        }
    }

    /**
     * Gather projects for this run
     */
    async gatherProjects() {
        const queriesForThisRun = this.getQueriesForRun();
        
        for (const query of queriesForThisRun) {
            console.log(`🔍 Fetching projects for query: ${query}`);
            
            try {
                const projects = await this.fetchProjects(query);
                this.results.push(...projects);
                
                // Add delay between queries to be respectful
                await this.delay(2000);
                
            } catch (error) {
                console.error(`❌ Error fetching for query "${query}":`, error);
            }
        }
        
        console.log(`📈 Gathered ${this.results.length} projects in this run`);
    }

    /**
     * Get queries for current run (distribute queries across runs)
     */
    getQueriesForRun() {
        const queriesPerRun = Math.ceil(this.searchQueries.length / this.maxRuns);
        const startIndex = this.runCount * queriesPerRun;
        const endIndex = Math.min(startIndex + queriesPerRun, this.searchQueries.length);
        
        return this.searchQueries.slice(startIndex, endIndex);
    }

    /**
     * Fetch projects for a specific search query
     */
    async fetchProjects(query) {
        const projects = [];
        const maxPages = 3; // Fetch up to 3 pages per query
        
        for (let page = 1; page <= maxPages; page++) {
            try {
                const url = `${this.baseUrl}/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=50&page=${page}`;
                
                const response = await fetch(url);
                if (!response.ok) {
                    if (response.status === 403) {
                        console.warn('⚠️ Rate limit hit, stopping for this query');
                        break;
                    }
                    throw new Error(`HTTP ${response.status}`);
                }
                
                const data = await response.json();
                
                if (data.items && data.items.length > 0) {
                    // Process projects and add language data
                    const processedProjects = await this.processProjects(data.items);
                    projects.push(...processedProjects);
                    
                    console.log(`  Page ${page}: ${data.items.length} projects`);
                } else {
                    console.log(`  Page ${page}: No more projects`);
                    break;
                }
                
                // Add delay between pages
                await this.delay(1000);
                
            } catch (error) {
                console.error(`  ❌ Error on page ${page}:`, error);
                break;
            }
        }
        
        return projects;
    }

    /**
     * Process raw project data and add language information
     */
    async processProjects(repos) {
        const processed = [];
        
        for (const repo of repos) {
            try {
                // Get language data
                const languages = await this.fetchLanguages(repo.full_name);
                
                // Get good first issues
                const hasGoodFirstIssues = await this.checkGoodFirstIssues(repo.full_name);
                
                const project = {
                    name: repo.name,
                    fullName: repo.full_name,
                    description: repo.description || 'No description available',
                    languages: languages,
                    primaryLanguage: languages.length > 0 ? languages[0].name : 'Unknown',
                    stars: repo.stargazers_count,
                    forks: repo.forks_count,
                    topics: repo.topics || [],
                    url: repo.html_url,
                    avatar: repo.owner.avatar_url + '&size=40',
                    created_at: repo.created_at,
                    updated_at: repo.updated_at,
                    open_issues: repo.open_issues_count,
                    has_wiki: repo.has_wiki,
                    has_discussions: repo.has_discussions,
                    has_good_first_issues: hasGoodFirstIssues,
                    starTrendData: null // Placeholder for future implementation
                };
                
                processed.push(project);
                
                // Add delay between individual repo processing
                await this.delay(100);
                
            } catch (error) {
                console.error(`❌ Error processing ${repo.full_name}:`, error);
            }
        }
        
        return processed;
    }

    /**
     * Fetch language data for a repository
     */
    async fetchLanguages(repoFullName) {
        try {
            const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/languages`);
            if (response.ok) {
                const languagesData = await response.json();
                return this.processLanguagesData(languagesData);
            }
        } catch (error) {
            console.error(`❌ Error fetching languages for ${repoFullName}:`, error);
        }
        
        return [{ name: 'Unknown', percentage: 100 }];
    }

    /**
     * Check if repository has good first issues
     */
    async checkGoodFirstIssues(repoFullName) {
        try {
            const response = await fetch(`${this.baseUrl}/search/issues?q=repo:${repoFullName}+label:"good+first+issue"+state:open`);
            if (response.ok) {
                const data = await response.json();
                return data.total_count > 0;
            }
        } catch (error) {
            console.error(`❌ Error checking good first issues for ${repoFullName}:`, error);
        }
        
        return false;
    }

    /**
     * Process GitHub API language data
     */
    processLanguagesData(languagesData) {
        const totalBytes = Object.values(languagesData).reduce((sum, bytes) => sum + bytes, 0);
        
        return Object.entries(languagesData)
            .map(([name, bytes]) => ({
                name: name,
                percentage: Math.round((bytes / totalBytes) * 100)
            }))
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 3); // Keep top 3 languages
    }

    /**
     * Save results for this run
     */
    async saveResults() {
        const runData = {
            runNumber: this.runCount + 1,
            timestamp: new Date().toISOString(),
            projectCount: this.results.length,
            projects: this.results
        };
        
        // Save to localStorage (for demo purposes)
        // In production, this would save to a database or file
        const key = `dataGatherer_run_${this.runCount + 1}`;
        localStorage.setItem(key, JSON.stringify(runData));
        
        console.log(`💾 Saved run ${this.runCount + 1} with ${this.results.length} projects`);
    }

    /**
     * Schedule next run
     */
    scheduleNextRun() {
        const nextRunTime = new Date(Date.now() + (this.intervalMinutes * 60 * 1000));
        console.log(`⏰ Next run scheduled for: ${nextRunTime.toISOString()}`);
        
        setTimeout(() => {
            this.runCount++;
            this.run();
        }, this.intervalMinutes * 60 * 1000);
    }

    /**
     * Finalize data after all runs
     */
    async finalizeData() {
        try {
            // Combine all runs
            const allProjects = [];
            
            for (let i = 1; i <= this.maxRuns; i++) {
                const key = `dataGatherer_run_${i}`;
                const runData = localStorage.getItem(key);
                
                if (runData) {
                    const parsed = JSON.parse(runData);
                    allProjects.push(...parsed.projects);
                }
            }
            
            // Remove duplicates based on fullName
            const uniqueProjects = this.removeDuplicates(allProjects);
            
            // Sort by stars and other criteria
            const sortedProjects = this.sortProjects(uniqueProjects);
            
            // Save final combined data
            const finalData = {
                date: new Date().toDateString(),
                timestamp: new Date().toISOString(),
                totalProjects: sortedProjects.length,
                projects: sortedProjects
            };
            
            localStorage.setItem('openSourceFinderProjects', JSON.stringify(finalData));
            
            console.log('🎉 Data gathering completed successfully!');
            console.log(`📊 Total unique projects: ${sortedProjects.length}`);
            console.log(`💾 Final data saved for main website`);
            
        } catch (error) {
            console.error('❌ Error finalizing data:', error);
        }
    }

    /**
     * Remove duplicate projects
     */
    removeDuplicates(projects) {
        const seen = new Set();
        return projects.filter(project => {
            if (seen.has(project.fullName)) {
                return false;
            }
            seen.add(project.fullName);
            return true;
        });
    }

    /**
     * Sort projects by various criteria
     */
    sortProjects(projects) {
        return projects.sort((a, b) => {
            // Primary sort: stars
            if (b.stars !== a.stars) {
                return b.stars - a.stars;
            }
            
            // Secondary sort: forks
            if (b.forks !== a.forks) {
                return b.forks - a.forks;
            }
            
            // Tertiary sort: recent updates
            return new Date(b.updated_at) - new Date(a.updated_at);
        });
    }

    /**
     * Utility delay function
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataGatherer;
}

// Auto-run if this script is executed directly
if (typeof window === 'undefined') {
    // Node.js environment
    const gatherer = new DataGatherer();
    gatherer.run();
} else {
    // Browser environment - make available globally
    window.DataGatherer = DataGatherer;
    
    // Auto-start if called
    if (window.autoStartDataGathering) {
        const gatherer = new DataGatherer();
        gatherer.run();
    }
}

console.log('📋 Data Gatherer script loaded');
console.log('💡 To start gathering, create an instance and call run():');
console.log('   const gatherer = new DataGatherer();');
console.log('   gatherer.run();');

