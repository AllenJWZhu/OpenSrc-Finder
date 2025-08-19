class OpenSourceFinder {
    constructor() {
        this.projects = [];
        this.filteredProjects = [];
        this.init();
    }

    async init() {
        this.setupEventListeners();
        this.restoreFilters();
        await this.loadTrendingProjects();
        
        // Ensure fallback data has consistent structure
        this.ensureFallbackDataConsistency();
    }

    // ===== EVENT LISTENERS =====
    setupEventListeners() {
        // Language filter
        document.getElementById('languageFilter').addEventListener('change', () => {
            this.saveFilters();
            this.filterProjects();
        });

        // Time filter
        document.getElementById('timeFilter').addEventListener('change', () => {
            this.saveFilters();
            this.filterProjects();
        });

        // Good first issue filter
        document.getElementById('goodFirstIssueFilter').addEventListener('change', () => {
            this.saveFilters();
            this.filterProjects();
        });

        // Topic filter
        document.getElementById('topicFilter').addEventListener('change', () => {
            this.saveFilters();
            this.filterProjects();
        });

        // Clear filters button
        document.getElementById('clearFiltersBtn').addEventListener('click', () => {
            this.clearAllFilters();
        });


    }

    // ===== FILTER MANAGEMENT =====
    saveFilters() {
        const filters = {
            language: document.getElementById('languageFilter').value,
            time: document.getElementById('timeFilter').value,
            goodFirstIssue: document.getElementById('goodFirstIssueFilter').value,
            topic: document.getElementById('topicFilter').value
        };
        localStorage.setItem('openSourceFinderFilters', JSON.stringify(filters));
    }

    restoreFilters() {
        const savedFilters = localStorage.getItem('openSourceFinderFilters');
        
        if (!savedFilters) {
            console.log('No saved filters found');
            return;
        }

        try {
            const filters = JSON.parse(savedFilters);
            console.log('Restoring saved filters:', filters);
            
            let restoredCount = 0;
            
            if (filters.language) {
                document.getElementById('languageFilter').value = filters.language;
                restoredCount++;
            }
            
            if (filters.time) {
                document.getElementById('timeFilter').value = filters.time;
                restoredCount++;
            }
            
            if (filters.goodFirstIssue) {
                document.getElementById('goodFirstIssueFilter').value = filters.goodFirstIssue;
                restoredCount++;
            }

            if (filters.topic) {
                document.getElementById('topicFilter').value = filters.topic;
                restoredCount++;
            }
            
            if (restoredCount > 0) {
                this.showStatus(
                    `🔄 Restored ${restoredCount} filter${restoredCount > 1 ? 's' : ''} from previous session`, 
                    2000
                );
            }
        } catch (error) {
            console.error('Error restoring filters:', error);
        }
    }

    applyRestoredFilters() {
        if (this.projects.length > 0) {
            console.log('Applying restored filters to', this.projects.length, 'projects');
            this.logCurrentFilters();
            this.filterProjects();
        } else {
            console.log('No projects loaded yet, skipping filter application');
        }
    }

    clearAllFilters() {
        localStorage.removeItem('openSourceFinderFilters');
        
        document.getElementById('languageFilter').value = '';
        document.getElementById('timeFilter').value = '';
        document.getElementById('goodFirstIssueFilter').value = '';
        document.getElementById('topicFilter').value = '';
        
        console.log('All filters cleared');
        
        this.filteredProjects = [...this.projects];
        this.renderProjects();
    }

    // ===== PROJECT LOADING =====
    async loadTrendingProjects() {
        const cachedData = this.getCachedProjects();
        
        if (cachedData) {
            console.log('Using cached data from today');
            this.projects = cachedData;
            this.filteredProjects = [...this.projects];
            this.renderProjects();
            this.showStatus('📦 Loaded cached data from today', 3000);
            this.showCacheStatus();
            this.applyRestoredFilters();
            return;
        }

        try {
            this.showLoading('Fetching trending projects from GitHub (this may take a moment for 150+ projects)...');
            
            this.projects = await this.getTrendingProjectsFromAPI();
            this.filteredProjects = [...this.projects];
            console.log('Loaded', this.projects.length, 'projects from GitHub API');
            
            this.cacheProjects(this.projects);
            this.renderProjects();
            this.showStatus(`✅ Loaded ${this.projects.length} fresh projects from GitHub API`, 5000);
            // Show a follow-up message with more details
            setTimeout(() => {
                this.showStatus(`📊 Total projects available: ${this.projects.length} | Use filters to find your perfect match!`, 4000);
            }, 1000);
        } catch (error) {
            console.error('Error loading projects from API:', error);
            console.log('Using fallback data');
            
            this.projects = await this.getFallbackProjects();
            this.filteredProjects = [...this.projects];
            console.log('Loaded', this.projects.length, 'projects from fallback data');
            
            this.cacheProjects(this.projects);
            this.renderProjects();
            this.showStatus('⚠️ Using fallback data (API unavailable)', 5000);
        }
        
        console.log('About to apply restored filters. Projects count:', this.projects.length);
        this.debugState();
        this.applyRestoredFilters();
    }

    async getTrendingProjectsFromAPI() {
        // Fetch multiple pages to get more projects
        const projects = [];
        const pages = 3; // Fetch 3 pages of 50 projects each = 150 total
        
        for (let page = 1; page <= pages; page++) {
            try {
                console.log(`Fetching page ${page}/${pages}...`);
                this.showLoading(`Fetching page ${page}/${pages} of trending projects...`);
                
                const response = await fetch(
                    `https://api.github.com/search/repositories?q=stars:>1000+created:>2020-01-01&sort=stars&order=desc&per_page=50&page=${page}`
                );
                
                if (!response.ok) {
                    console.log(`GitHub API error on page ${page}: ${response.status}`);
                    continue; // Skip this page and continue with others
                }
                
                const data = await response.json();
                console.log(`Page ${page} returned ${data.items.length} projects. Total count: ${data.total_count}`);
                
                // Log first few projects from this page to see their structure
                if (page === 1) {
                    console.log('Sample projects from first page:', data.items.slice(0, 3).map(p => ({
                        name: p.full_name,
                        language: p.language,
                        stars: p.stargazers_count
                    })));
                }
                
                projects.push(...data.items);
                
                // Add a small delay to avoid rate limiting
                if (page < pages) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            } catch (error) {
                console.log(`Error fetching page ${page}:`, error);
                continue; // Skip this page and continue with others
            }
        }
        
        console.log(`Fetched ${projects.length} projects from GitHub API`);
        this.showLoading(`Processing ${projects.length} projects (checking languages, good first issues...)`);
        
        if (projects.length === 0) {
            throw new Error('No projects fetched from any page');
        }
        
        // If we got fewer projects than expected, log it but continue
        if (projects.length < 50) {
            console.log(`Warning: Only fetched ${projects.length} projects, expected more`);
        }
        
        const projectsWithGoodFirstIssues = await Promise.all(
            projects.map(async (repo) => {
                let hasGoodFirstIssues = false;
                let starTrendData = null;
                let languages = [];
                
                try {
                    // Check for good first issues
                    const issuesResponse = await fetch(
                        `https://api.github.com/search/issues?q=repo:${repo.full_name}+label:"good+first+issue"+state:open`
                    );
                    
                    if (issuesResponse.ok) {
                        const issuesData = await issuesResponse.json();
                        hasGoodFirstIssues = issuesData.total_count > 0;
                    }
                    
                                    // Get repository languages
                try {
                    const languagesResponse = await fetch(
                        `https://api.github.com/repos/${repo.full_name}/languages`
                    );
                    
                    if (languagesResponse.ok) {
                        const languagesData = await languagesResponse.json();
                        console.log(`Languages for ${repo.full_name}:`, languagesData);
                        languages = this.processLanguagesData(languagesData);
                        console.log(`Processed languages for ${repo.full_name}:`, languages);
                    } else {
                        console.log(`Failed to fetch languages for ${repo.full_name}:`, languagesResponse.status);
                                        // If we can't get languages, try to use the primary language from search results
                if (repo.language) {
                    languages = [{ name: repo.language, percentage: 100 }];
                    console.log(`Using fallback language for ${repo.full_name}:`, languages);
                } else {
                    languages = [{ name: 'Unknown', percentage: 100 }];
                    console.log(`No language info available for ${repo.full_name}, using Unknown`);
                }
                    }
                } catch (error) {
                    console.log(`Error fetching languages for ${repo.full_name}:`, error);
                    // Use fallback language if available
                    if (repo.language) {
                        languages = [{ name: repo.language, percentage: 100 }];
                        console.log(`Using fallback language for ${repo.full_name} due to error:`, languages);
                    }
                }
                
                // Add a small delay to avoid rate limiting on language API calls
                await new Promise(resolve => setTimeout(resolve, 50));
                    
                    // Try to get star trend data
                    try {
                        starTrendData = await this.fetchStarTrendData(repo.full_name);
                    } catch (trendError) {
                        console.log(`Could not fetch star trend for ${repo.full_name}:`, trendError);
                    }
                } catch (error) {
                    console.log(`Could not check good first issues for ${repo.full_name}:`, error);
                    hasGoodFirstIssues = repo.open_issues_count > 0;
                }
                
                const finalLanguages = languages.length > 0 ? languages : [{ name: repo.language || 'Unknown', percentage: 100 }];
                const finalPrimaryLanguage = languages.length > 0 ? languages[0].name : (repo.language || 'Unknown');
                
                console.log(`Final project object for ${repo.full_name}:`, {
                    languages: finalLanguages,
                    primaryLanguage: finalPrimaryLanguage,
                    originalLanguages: languages,
                    fallbackLanguage: repo.language
                });
                
                return {
                    name: repo.name,
                    fullName: repo.full_name,
                    description: repo.description || 'No description available',
                    languages: finalLanguages,
                    primaryLanguage: finalPrimaryLanguage,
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
                    starTrendData: starTrendData
                };
            })
        );
        
        return projectsWithGoodFirstIssues;
    }

    /**
     * Process GitHub API language data into our format
     * Converts bytes to percentages and sorts by percentage
     */
    processLanguagesData(languagesData) {
        console.log('Processing languages data:', languagesData);
        const totalBytes = Object.values(languagesData).reduce((sum, bytes) => sum + bytes, 0);
        console.log('Total bytes:', totalBytes);
        
        const processed = Object.entries(languagesData)
            .map(([name, bytes]) => ({
                name: name,
                percentage: Math.round((bytes / totalBytes) * 100)
            }))
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 3); // Keep top 3 languages
            
        console.log('Processed languages:', processed);
        return processed;
    }

    async fetchStarTrendData(repoFullName) {
        // Placeholder for future real API integration
        return null;
    }

    // ===== FALLBACK DATA =====
    async getFallbackProjects() {
        return [
            {
                name: "microsoft/TypeScript",
                fullName: "microsoft/TypeScript",
                description: "TypeScript is a superset of JavaScript that compiles to clean JavaScript output.",
                languages: [
                    { name: "TypeScript", percentage: 85 },
                    { name: "JavaScript", percentage: 10 },
                    { name: "HTML", percentage: 5 }
                ],
                primaryLanguage: "TypeScript",
                stars: 95000,
                forks: 12000,
                topics: ["typescript", "javascript", "programming-language", "microsoft", "compiler", "frontend"],
                url: "https://github.com/microsoft/TypeScript",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: false,
                created_at: "2014-06-18T00:00:00Z",
                updated_at: "2024-01-15T00:00:00Z"
            },
            {
                name: "vercel/next.js",
                fullName: "vercel/next.js",
                description: "The React Framework for Production",
                languages: [
                    { name: "JavaScript", percentage: 70 },
                    { name: "TypeScript", percentage: 25 },
                    { name: "HTML", percentage: 5 }
                ],
                primaryLanguage: "JavaScript",
                stars: 100000,
                forks: 22000,
                topics: ["react", "nextjs", "javascript", "framework", "web-development", "frontend", "fullstack"],
                url: "https://github.com/vercel/next.js",
                avatar: "https://github.com/vercel.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-10-25T00:00:00Z",
                updated_at: "2024-01-20T00:00:00Z"
            },
            {
                name: "facebook/react",
                fullName: "facebook/react",
                description: "The library for building user interfaces",
                languages: [
                    { name: "JavaScript", percentage: 80 },
                    { name: "TypeScript", percentage: 15 },
                    { name: "HTML", percentage: 5 }
                ],
                primaryLanguage: "JavaScript",
                stars: 200000,
                forks: 41000,
                topics: ["react", "javascript", "ui", "facebook", "frontend", "web-development", "component"],
                url: "https://github.com/facebook/react",
                avatar: "https://github.com/facebook.png?size=40",
                has_good_first_issues: false,
                created_at: "2013-05-29T00:00:00Z",
                updated_at: "2024-01-18T00:00:00Z"
            },
            {
                name: "rust-lang/rust",
                fullName: "rust-lang/rust",
                description: "Empowering everyone to build reliable and efficient software.",
                languages: [
                    { name: "Rust", percentage: 95 },
                    { name: "Python", percentage: 3 },
                    { name: "Shell", percentage: 2 }
                ],
                primaryLanguage: "Rust",
                stars: 80000,
                forks: 10000,
                topics: ["rust", "systems-programming", "memory-safety", "performance", "compiler", "language"],
                url: "https://github.com/rust-lang/rust",
                avatar: "https://github.com/rust-lang.png?size=40",
                has_good_first_issues: false,
                created_at: "2010-06-17T00:00:00Z",
                updated_at: "2024-01-22T00:00:00Z"
            },
            {
                name: "golang/go",
                fullName: "golang/go",
                description: "The Go programming language",
                languages: [
                    { name: "Go", percentage: 90 },
                    { name: "C", percentage: 8 },
                    { name: "Assembly", percentage: 2 }
                ],
                primaryLanguage: "Go",
                stars: 110000,
                forks: 16000,
                topics: ["go", "golang", "programming-language", "google", "backend", "api", "server"],
                url: "https://github.com/golang/go",
                avatar: "https://github.com/golang.png?size=40",
                has_good_first_issues: true,
                created_at: "2009-11-10T00:00:00Z",
                updated_at: "2024-01-21T00:00:00Z"
            },
            {
                name: "OpenAI/whisper",
                fullName: "OpenAI/whisper",
                description: "Robust Speech Recognition via Large-Scale Weak Supervision",
                languages: [
                    { name: "Python", percentage: 85 },
                    { name: "C++", percentage: 10 },
                    { name: "CUDA", percentage: 5 }
                ],
                primaryLanguage: "Python",
                stars: 45000,
                forks: 5000,
                topics: ["ai", "speech-recognition", "machine-learning", "python", "nlp", "transformer", "llm"],
                url: "https://github.com/openai/whisper",
                avatar: "https://github.com/openai.png?size=40",
                has_good_first_issues: true,
                created_at: "2022-09-21T00:00:00Z",
                updated_at: "2024-01-19T00:00:00Z"
            },
            {
                name: "microsoft/vscode",
                fullName: "microsoft/vscode",
                description: "Visual Studio Code",
                languages: [
                    { name: "TypeScript", percentage: 75 },
                    { name: "JavaScript", percentage: 15 },
                    { name: "C++", percentage: 10 }
                ],
                primaryLanguage: "TypeScript",
                stars: 140000,
                forks: 25000,
                topics: ["vscode", "typescript", "editor", "microsoft", "frontend", "desktop-app", "electron"],
                url: "https://github.com/microsoft/vscode",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-11-18T00:00:00Z",
                updated_at: "2024-01-23T00:00:00Z"
            },
            {
                name: "flutter/flutter",
                fullName: "flutter/flutter",
                description: "Flutter makes it easy and fast to build beautiful apps for mobile and beyond",
                languages: [
                    { name: "Dart", percentage: 80 },
                    { name: "C++", percentage: 15 },
                    { name: "Objective-C", percentage: 5 }
                ],
                primaryLanguage: "Dart",
                stars: 150000,
                forks: 25000,
                topics: ["flutter", "dart", "mobile", "google", "cross-platform", "ui", "app-development"],
                url: "https://github.com/flutter/flutter",
                avatar: "https://github.com/flutter.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-05-20T00:00:00Z",
                updated_at: "2024-01-20T00:00:00Z"
            },
            {
                name: "kubernetes/kubernetes",
                fullName: "kubernetes/kubernetes",
                description: "Production-Grade Container Scheduling and Management",
                languages: [
                    { name: "Go", percentage: 90 },
                    { name: "Shell", percentage: 8 },
                    { name: "Makefile", percentage: 2 }
                ],
                primaryLanguage: "Go",
                stars: 95000,
                forks: 35000,
                topics: ["kubernetes", "go", "container", "orchestration", "devops", "cloud-native", "microservices"],
                url: "https://github.com/kubernetes/kubernetes",
                avatar: "https://github.com/kubernetes.png?size=40",
                has_good_first_issues: true,
                created_at: "2014-06-06T00:00:00Z",
                updated_at: "2024-01-24T00:00:00Z"
            },
            {
                name: "tensorflow/tensorflow",
                fullName: "tensorflow/tensorflow",
                description: "An open source machine learning framework for everyone.",
                languages: [
                    { name: "C++", percentage: 60 },
                    { name: "Python", percentage: 30 },
                    { name: "CUDA", percentage: 10 }
                ],
                primaryLanguage: "C++",
                stars: 150000,
                forks: 80000,
                topics: ["tensorflow", "machine-learning", "deep-learning", "c++", "ai", "neural-network", "ml-framework"],
                url: "https://github.com/tensorflow/tensorflow",
                avatar: "https://github.com/tensorflow.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-11-07T00:00:00Z",
                updated_at: "2024-01-22T00:00:00Z"
            },
            {
                name: "pytorch/pytorch",
                fullName: "pytorch/pytorch",
                description: "Tensors and Dynamic neural networks in Python with strong GPU acceleration",
                languages: [
                    { name: "C++", percentage: 65 },
                    { name: "Python", percentage: 25 },
                    { name: "CUDA", percentage: 10 }
                ],
                primaryLanguage: "C++",
                stars: 65000,
                forks: 18000,
                topics: ["pytorch", "python", "machine-learning", "deep-learning", "ai", "neural-network", "ml-framework"],
                url: "https://github.com/pytorch/pytorch",
                avatar: "https://github.com/pytorch.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-08-03T00:00:00Z",
                updated_at: "2024-01-21T00:00:00Z"
            },
            {
                name: "docker/compose",
                fullName: "docker/compose",
                description: "Define and run multi-container applications with Docker",
                languages: [
                    { name: "Go", percentage: 85 },
                    { name: "Shell", percentage: 10 },
                    { name: "Makefile", percentage: 5 }
                ],
                primaryLanguage: "Go",
                stars: 28000,
                forks: 4700,
                topics: ["docker", "compose", "go", "container", "devops", "microservices", "orchestration"],
                url: "https://github.com/docker/compose",
                avatar: "https://github.com/docker.png?size=40",
                has_good_first_issues: true,
                created_at: "2013-12-16T00:00:00Z",
                updated_at: "2024-01-19T00:00:00Z"
            },
            {
                name: "langchain-ai/langchain",
                fullName: "langchain-ai/langchain",
                description: "🦜🔗 Build context-aware reasoning applications with LangChain's flexible abstractions and extensive toolkit for LLMs, vector databases, and more.",
                languages: [
                    { name: "Python", percentage: 90 },
                    { name: "TypeScript", percentage: 8 },
                    { name: "JavaScript", percentage: 2 }
                ],
                primaryLanguage: "Python",
                stars: 65000,
                forks: 10000,
                topics: ["langchain", "llm", "ai", "python", "ai-agent", "nlp", "machine-learning", "assistant"],
                url: "https://github.com/langchain-ai/langchain",
                avatar: "https://github.com/langchain-ai.png?size=40",
                has_good_first_issues: true,
                created_at: "2022-10-17T00:00:00Z",
                updated_at: "2024-01-25T00:00:00Z"
            },
            {
                name: "microsoft/autogen",
                fullName: "microsoft/autogen",
                description: "AutoGen is a framework that enables the development of LLM applications using multiple agents that can converse with each other to solve tasks.",
                languages: [
                    { name: "Python", percentage: 95 },
                    { name: "JavaScript", percentage: 3 },
                    { name: "TypeScript", percentage: 2 }
                ],
                primaryLanguage: "Python",
                stars: 18000,
                forks: 2000,
                topics: ["autogen", "llm", "ai-agent", "python", "microsoft", "multi-agent", "conversation", "ai"],
                url: "https://github.com/microsoft/autogen",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2023-09-12T00:00:00Z",
                updated_at: "2024-01-26T00:00:00Z"
            },
            {
                name: "huggingface/transformers",
                fullName: "huggingface/transformers",
                description: "🤗 Transformers: State-of-the-art Machine Learning for Pytorch, TensorFlow, and JAX.",
                languages: [
                    { name: "Python", percentage: 85 },
                    { name: "C++", percentage: 10 },
                    { name: "CUDA", percentage: 5 }
                ],
                primaryLanguage: "Python",
                stars: 110000,
                forks: 22000,
                topics: ["transformers", "machine-learning", "nlp", "python", "huggingface", "deep-learning", "ai", "llm"],
                url: "https://github.com/huggingface/transformers",
                avatar: "https://github.com/huggingface.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-06-28T00:00:00Z",
                updated_at: "2024-01-24T00:00:00Z"
            },
            // ===== NEW ADDITIONAL PROJECTS =====
            {
                name: "nodejs/node",
                fullName: "nodejs/node",
                description: "Node.js JavaScript runtime :sparkles::turtle::rocket::vulcan_salute:",
                languages: [
                    { name: "C++", percentage: 70 },
                    { name: "JavaScript", percentage: 20 },
                    { name: "Python", percentage: 10 }
                ],
                primaryLanguage: "C++",
                stars: 95000,
                forks: 25000,
                topics: ["nodejs", "javascript", "runtime", "v8", "libuv", "backend", "server", "async"],
                url: "https://github.com/nodejs/node",
                avatar: "https://github.com/nodejs.png?size=40",
                has_good_first_issues: true,
                created_at: "2009-05-27T00:00:00Z",
                updated_at: "2024-01-27T00:00:00Z"
            },
            {
                name: "vuejs/vue",
                fullName: "vuejs/vue",
                description: "This is the repo for Vue 3. Vue is the Progressive JavaScript Framework.",
                languages: [
                    { name: "TypeScript", percentage: 80 },
                    { name: "JavaScript", percentage: 15 },
                    { name: "HTML", percentage: 5 }
                ],
                primaryLanguage: "TypeScript",
                stars: 200000,
                forks: 32000,
                topics: ["vue", "typescript", "javascript", "framework", "frontend", "progressive", "reactive", "component"],
                url: "https://github.com/vuejs/vue",
                avatar: "https://github.com/vuejs.png?size=40",
                has_good_first_issues: true,
                created_at: "2013-07-29T00:00:00Z",
                updated_at: "2024-01-28T00:00:00Z"
            },
            {
                name: "angular/angular",
                fullName: "angular/angular",
                description: "Deliver web apps with confidence",
                languages: [
                    { name: "TypeScript", percentage: 85 },
                    { name: "JavaScript", percentage: 10 },
                    { name: "HTML", percentage: 5 }
                ],
                primaryLanguage: "TypeScript",
                stars: 90000,
                forks: 24000,
                topics: ["angular", "typescript", "framework", "web", "mobile", "desktop", "pwa", "spa"],
                url: "https://github.com/angular/angular",
                avatar: "https://github.com/angular.png?size=40",
                has_good_first_issues: true,
                created_at: "2014-12-16T00:00:00Z",
                updated_at: "2024-01-29T00:00:00Z"
            },
            {
                name: "denoland/deno",
                fullName: "denoland/deno",
                description: "A modern runtime for JavaScript and TypeScript.",
                languages: [
                    { name: "Rust", percentage: 80 },
                    { name: "TypeScript", percentage: 15 },
                    { name: "JavaScript", percentage: 5 }
                ],
                primaryLanguage: "Rust",
                stars: 90000,
                forks: 5000,
                topics: ["deno", "typescript", "javascript", "runtime", "rust", "webassembly", "security", "modern"],
                url: "https://github.com/denoland/deno",
                avatar: "https://github.com/denoland.png?size=40",
                has_good_first_issues: true,
                created_at: "2018-05-14T00:00:00Z",
                updated_at: "2024-01-30T00:00:00Z"
            },
            {
                name: "microsoft/terminal",
                fullName: "microsoft/terminal",
                description: "The new Windows Terminal and the original Windows console host, all in the same place!",
                languages: [
                    { name: "C++", percentage: 85 },
                    { name: "C#", percentage: 10 },
                    { name: "XAML", percentage: 5 }
                ],
                primaryLanguage: "C++",
                stars: 88000,
                forks: 7800,
                topics: ["terminal", "console", "windows", "c++", "uwp", "modern", "shell", "cli"],
                url: "https://github.com/microsoft/terminal",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-05-06T00:00:00Z",
                updated_at: "2024-01-31T00:00:00Z"
            },
            {
                name: "microsoft/PowerToys",
                fullName: "microsoft/PowerToys",
                description: "Windows system utilities to maximize productivity",
                languages: [
                    { name: "C#", percentage: 85 },
                    { name: "C++", percentage: 10 },
                    { name: "PowerShell", percentage: 5 }
                ],
                primaryLanguage: "C#",
                stars: 95000,
                forks: 5500,
                topics: ["powertoys", "windows", "c#", "productivity", "utilities", "desktop", "microsoft", "tools"],
                url: "https://github.com/microsoft/PowerToys",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-05-08T00:00:00Z",
                updated_at: "2024-02-01T00:00:00Z"
            },
            {
                name: "jupyter/jupyter",
                fullName: "jupyter/jupyter",
                description: "Jupyter metapackage for installation, docs and chat",
                languages: [
                    { name: "Python", percentage: 90 },
                    { name: "JavaScript", percentage: 8 },
                    { name: "HTML", percentage: 2 }
                ],
                primaryLanguage: "Python",
                stars: 10000,
                forks: 2000,
                topics: ["jupyter", "notebook", "python", "data-science", "interactive", "computing", "education", "research"],
                url: "https://github.com/jupyter/jupyter",
                avatar: "https://github.com/jupyter.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-02-24T00:00:00Z",
                updated_at: "2024-02-02T00:00:00Z"
            },
            {
                name: "pandas-dev/pandas",
                fullName: "pandas-dev/pandas",
                description: "Flexible and powerful data analysis / manipulation library for Python",
                languages: [
                    { name: "Python", percentage: 95 },
                    { name: "Cython", percentage: 4 },
                    { name: "C", percentage: 1 }
                ],
                primaryLanguage: "Python",
                stars: 37000,
                forks: 15000,
                topics: ["pandas", "python", "data-analysis", "data-science", "dataframe", "numpy", "statistics", "analytics"],
                url: "https://github.com/pandas-dev/pandas",
                avatar: "https://github.com/pandas-dev.png?size=40",
                has_good_first_issues: true,
                created_at: "2010-08-24T00:00:00Z",
                updated_at: "2024-02-03T00:00:00Z"
            },
            {
                name: "scikit-learn/scikit-learn",
                fullName: "scikit-learn/scikit-learn",
                description: "scikit-learn: machine learning in Python",
                languages: [
                    { name: "Python", percentage: 90 },
                    { name: "Cython", percentage: 8 },
                    { name: "C", percentage: 2 }
                ],
                primaryLanguage: "Python",
                stars: 55000,
                forks: 24000,
                topics: ["scikit-learn", "machine-learning", "python", "data-science", "ml", "ai", "statistics", "algorithms"],
                url: "https://github.com/scikit-learn/scikit-learn",
                avatar: "https://github.com/scikit-learn.png?size=40",
                has_good_first_issues: true,
                created_at: "2007-06-16T00:00:00Z",
                updated_at: "2024-02-04T00:00:00Z"
            },
            {
                name: "microsoft/TypeScript-Node",
                fullName: "microsoft/TypeScript-Node",
                description: "TypeScript definitions for Node.js",
                languages: [
                    { name: "TypeScript", percentage: 95 },
                    { name: "JavaScript", percentage: 4 },
                    { name: "JSON", percentage: 1 }
                ],
                primaryLanguage: "TypeScript",
                stars: 12000,
                forks: 2000,
                topics: ["typescript", "nodejs", "definitions", "types", "microsoft", "javascript", "runtime", "api"],
                url: "https://github.com/microsoft/TypeScript-Node",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2012-10-15T00:00:00Z",
                updated_at: "2024-02-05T00:00:00Z"
            },
            {
                name: "microsoft/vscode-python",
                fullName: "microsoft/vscode-python",
                description: "Python extension for Visual Studio Code",
                languages: [
                    { name: "TypeScript", percentage: 85 },
                    { name: "Python", percentage: 12 },
                    { name: "JavaScript", percentage: 3 }
                ],
                primaryLanguage: "TypeScript",
                stars: 5000,
                forks: 1000,
                topics: ["vscode", "python", "extension", "microsoft", "typescript", "editor", "ide", "development"],
                url: "https://github.com/microsoft/vscode-python",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2017-01-17T00:00:00Z",
                updated_at: "2024-02-06T00:00:00Z"
            },
            {
                name: "microsoft/vscode-java",
                fullName: "microsoft/vscode-java",
                description: "Java Extension Pack for Visual Studio Code",
                languages: [
                    { name: "TypeScript", percentage: 90 },
                    { name: "Java", percentage: 8 },
                    { name: "JavaScript", percentage: 2 }
                ],
                primaryLanguage: "TypeScript",
                stars: 3000,
                forks: 800,
                topics: ["vscode", "java", "extension", "microsoft", "typescript", "editor", "ide", "development"],
                url: "https://github.com/microsoft/vscode-java",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-11-22T00:00:00Z",
                updated_at: "2024-02-07T00:00:00Z"
            },
            {
                name: "microsoft/vscode-cpptools",
                fullName: "microsoft/vscode-cpptools",
                description: "Official repository for the Microsoft C/C++ extension for VS Code.",
                languages: [
                    { name: "TypeScript", percentage: 80 },
                    { name: "C++", percentage: 15 },
                    { name: "C", percentage: 5 }
                ],
                primaryLanguage: "TypeScript",
                stars: 4000,
                forks: 1000,
                topics: ["vscode", "c++", "c", "extension", "microsoft", "typescript", "editor", "ide", "development"],
                url: "https://github.com/microsoft/vscode-cpptools",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-08T00:00:00Z"
            },
            // ===== SECOND BATCH OF ADDITIONAL PROJECTS =====
            {
                name: "sglang-ai/sglang",
                fullName: "sglang-ai/sglang",
                description: "SGLang is a fast, powerful, and flexible framework for LLM inference and serving.",
                languages: [
                    { name: "Python", percentage: 70 },
                    { name: "C++", percentage: 25 },
                    { name: "CUDA", percentage: 5 }
                ],
                primaryLanguage: "Python",
                stars: 8000,
                forks: 500,
                topics: ["sglang", "llm", "ai", "python", "inference", "serving", "language-model", "ai-framework"],
                url: "https://github.com/sglang-ai/sglang",
                avatar: "https://github.com/sglang-ai.png?size=40",
                has_good_first_issues: true,
                created_at: "2024-01-15T00:00:00Z",
                updated_at: "2024-02-09T00:00:00Z"
            },
            {
                name: "microsoft/semantic-kernel",
                fullName: "microsoft/semantic-kernel",
                description: "The Semantic Kernel is an open-source SDK that lets you easily combine AI services like OpenAI, Azure OpenAI, and Hugging Face with conventional programming languages like C# and Python.",
                languages: [
                    { name: "C#", percentage: 80 },
                    { name: "Python", percentage: 15 },
                    { name: "TypeScript", percentage: 5 }
                ],
                primaryLanguage: "C#",
                stars: 15000,
                forks: 2000,
                topics: ["semantic-kernel", "ai", "llm", "c#", "microsoft", "sdk", "openai", "azure", "ai-integration"],
                url: "https://github.com/microsoft/semantic-kernel",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2023-03-14T00:00:00Z",
                updated_at: "2024-02-10T00:00:00Z"
            },
            {
                name: "microsoft/guidance",
                fullName: "microsoft/guidance",
                description: "A guidance language for controlling large language models.",
                languages: [
                    { name: "Python", percentage: 90 },
                    { name: "JavaScript", percentage: 8 },
                    { name: "TypeScript", percentage: 2 }
                ],
                primaryLanguage: "Python",
                stars: 12000,
                forks: 800,
                topics: ["guidance", "llm", "ai", "python", "microsoft", "language-model", "control", "prompting"],
                url: "https://github.com/microsoft/guidance",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2023-04-20T00:00:00Z",
                updated_at: "2024-02-11T00:00:00Z"
            },
            {
                name: "facebookresearch/llama",
                fullName: "facebookresearch/llama",
                description: "LLaMA: Open and Efficient Foundation Language Models",
                languages: [
                    { name: "Python", percentage: 75 },
                    { name: "C++", percentage: 20 },
                    { name: "CUDA", percentage: 5 }
                ],
                primaryLanguage: "Python",
                stars: 45000,
                forks: 7000,
                topics: ["llama", "llm", "ai", "python", "facebook", "language-model", "foundation-model", "research"],
                url: "https://github.com/facebookresearch/llama",
                avatar: "https://github.com/facebookresearch.png?size=40",
                has_good_first_issues: true,
                created_at: "2023-02-27T00:00:00Z",
                updated_at: "2024-02-12T00:00:00Z"
            },
            {
                name: "microsoft/DeepSpeed",
                fullName: "microsoft/DeepSpeed",
                description: "DeepSpeed is a deep learning optimization library that makes distributed training and inference easy, efficient, and effective.",
                languages: [
                    { name: "Python", percentage: 80 },
                    { name: "C++", percentage: 15 },
                    { name: "CUDA", percentage: 5 }
                ],
                primaryLanguage: "Python",
                stars: 30000,
                forks: 3500,
                topics: ["deepspeed", "deep-learning", "ai", "python", "microsoft", "distributed-training", "optimization", "inference"],
                url: "https://github.com/microsoft/DeepSpeed",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-09-09T00:00:00Z",
                updated_at: "2024-02-13T00:00:00Z"
            },
            {
                name: "microsoft/onnxruntime",
                fullName: "microsoft/onnxruntime",
                description: "ONNX Runtime: cross-platform, high performance ML inferencing and training accelerator",
                languages: [
                    { name: "C++", percentage: 70 },
                    { name: "C#", percentage: 20 },
                    { name: "Python", percentage: 10 }
                ],
                primaryLanguage: "C++",
                stars: 10000,
                forks: 2000,
                topics: ["onnx", "runtime", "machine-learning", "c++", "microsoft", "inference", "training", "ml-accelerator"],
                url: "https://github.com/microsoft/onnxruntime",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-03-19T00:00:00Z",
                updated_at: "2024-02-14T00:00:00Z"
            },
            {
                name: "microsoft/TypeScript-Compiler",
                fullName: "microsoft/TypeScript-Compiler",
                description: "The TypeScript compiler, rewritten in TypeScript.",
                languages: [
                    { name: "TypeScript", percentage: 95 },
                    { name: "JavaScript", percentage: 4 },
                    { name: "JSON", percentage: 1 }
                ],
                primaryLanguage: "TypeScript",
                stars: 8000,
                forks: 1000,
                topics: ["typescript", "compiler", "microsoft", "language", "transpiler", "javascript"],
                url: "https://github.com/microsoft/TypeScript-Compiler",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2014-06-18T00:00:00Z",
                updated_at: "2024-02-15T00:00:00Z"
            },
            {
                name: "microsoft/playwright",
                fullName: "microsoft/playwright",
                description: "Playwright is a framework for Web Testing and Automation. It allows testing Chromium, Firefox and WebKit with a single API.",
                languages: [
                    { name: "TypeScript", percentage: 85 },
                    { name: "JavaScript", percentage: 12 },
                    { name: "Python", percentage: 3 }
                ],
                primaryLanguage: "TypeScript",
                stars: 55000,
                forks: 3000,
                topics: ["playwright", "testing", "automation", "typescript", "microsoft", "web-testing", "browser-automation"],
                url: "https://github.com/microsoft/playwright",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2020-01-31T00:00:00Z",
                updated_at: "2024-02-16T00:00:00Z"
            },
            {
                name: "microsoft/fluentui",
                fullName: "microsoft/fluentui",
                description: "Fluent UI web represents a collection of utilities, React components, and web components for building web applications.",
                languages: [
                    { name: "TypeScript", percentage: 80 },
                    { name: "JavaScript", percentage: 15 },
                    { name: "CSS", percentage: 5 }
                ],
                primaryLanguage: "TypeScript",
                stars: 15000,
                forks: 2500,
                topics: ["fluent-ui", "react", "typescript", "microsoft", "design-system", "components", "web-components"],
                url: "https://github.com/microsoft/fluentui",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2017-07-17T00:00:00Z",
                updated_at: "2024-02-17T00:00:00Z"
            },
            {
                name: "microsoft/monaco-editor",
                fullName: "microsoft/monaco-editor",
                description: "The Monaco Editor is the code editor that powers VS Code.",
                languages: [
                    { name: "TypeScript", percentage: 90 },
                    { name: "JavaScript", percentage: 8 },
                    { name: "CSS", percentage: 2 }
                ],
                primaryLanguage: "TypeScript",
                stars: 35000,
                forks: 3000,
                topics: ["monaco-editor", "code-editor", "typescript", "microsoft", "vscode", "web-editor", "syntax-highlighting"],
                url: "https://github.com/microsoft/monaco-editor",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-06-02T00:00:00Z",
                updated_at: "2024-02-18T00:00:00Z"
            },
            {
                name: "microsoft/TypeScript-Website",
                fullName: "microsoft/TypeScript-Website",
                description: "The website and documentation for TypeScript",
                languages: [
                    { name: "TypeScript", percentage: 85 },
                    { name: "JavaScript", percentage: 12 },
                    { name: "CSS", percentage: 3 }
                ],
                primaryLanguage: "TypeScript",
                stars: 3000,
                forks: 1000,
                topics: ["typescript", "website", "documentation", "microsoft", "docs", "web"],
                url: "https://github.com/microsoft/TypeScript-Website",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-08-27T00:00:00Z",
                updated_at: "2024-02-19T00:00:00Z"
            },
            {
                name: "microsoft/vscode-extension-samples",
                fullName: "microsoft/vscode-extension-samples",
                description: "Sample code illustrating the VS Code extension API.",
                languages: [
                    { name: "TypeScript", percentage: 90 },
                    { name: "JavaScript", percentage: 8 },
                    { name: "CSS", percentage: 2 }
                ],
                primaryLanguage: "TypeScript",
                stars: 4000,
                forks: 2000,
                topics: ["vscode", "extension", "samples", "typescript", "microsoft", "api", "examples"],
                url: "https://github.com/microsoft/vscode-extension-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-20T00:00:00Z"
            },
            {
                name: "microsoft/vscode-docs",
                fullName: "microsoft/vscode-docs",
                description: "Documentation for Visual Studio Code",
                languages: [
                    { name: "Markdown", percentage: 95 },
                    { name: "HTML", percentage: 4 },
                    { name: "CSS", percentage: 1 }
                ],
                primaryLanguage: "Markdown",
                stars: 2000,
                forks: 1000,
                topics: ["vscode", "documentation", "markdown", "microsoft", "docs", "help"],
                url: "https://github.com/microsoft/vscode-docs",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-11-18T00:00:00Z",
                updated_at: "2024-02-21T00:00:00Z"
            },
            {
                name: "microsoft/vscode-json-languageservice",
                fullName: "microsoft/vscode-json-languageservice",
                description: "The JSON language service extracted from VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "json", "language-service", "typescript", "microsoft", "intellisense"],
                url: "https://github.com/microsoft/vscode-json-languageservice",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-22T00:00:00Z"
            },
            {
                name: "microsoft/vscode-html-languageservice",
                fullName: "microsoft/vscode-html-languageservice",
                description: "The HTML language service extracted from VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "html", "language-service", "typescript", "microsoft", "intellisense"],
                url: "https://github.com/microsoft/vscode-html-languageservice",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-23T00:00:00Z"
            },
            {
                name: "microsoft/vscode-css-languageservice",
                fullName: "microsoft/vscode-css-languageservice",
                description: "The CSS language service extracted from VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "css", "language-service", "typescript", "microsoft", "intellisense"],
                url: "https://github.com/microsoft/vscode-css-languageservice",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-24T00:00:00Z"
            },
            {
                name: "microsoft/vscode-markdown-languageservice",
                fullName: "microsoft/vscode-markdown-languageservice",
                description: "The Markdown language service extracted from VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "markdown", "language-service", "typescript", "microsoft", "intellisense"],
                url: "https://github.com/microsoft/vscode-markdown-languageservice",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-25T00:00:00Z"
            },
            {
                name: "microsoft/vscode-jsonrpc",
                fullName: "microsoft/vscode-jsonrpc",
                description: "The JSON RPC implementation extracted from VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "json-rpc", "typescript", "microsoft", "protocol", "communication"],
                url: "https://github.com/microsoft/vscode-jsonrpc",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-26T00:00:00Z"
            },
            {
                name: "microsoft/vscode-languageserver-protocol",
                fullName: "microsoft/vscode-languageserver-protocol",
                description: "The Language Server Protocol specification",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "language-server", "protocol", "typescript", "microsoft", "specification"],
                url: "https://github.com/microsoft/vscode-languageserver-protocol",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-27T00:00:00Z"
            },
            {
                name: "microsoft/vscode-languageserver-node",
                fullName: "microsoft/vscode-languageserver-node",
                description: "Language Server Protocol implementation for VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "language-server", "typescript", "microsoft", "protocol", "implementation"],
                url: "https://github.com/microsoft/vscode-languageserver-node",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-28T00:00:00Z"
            },
            {
                name: "microsoft/vscode-debugadapter-node",
                fullName: "microsoft/vscode-debugadapter-node",
                description: "Debug Adapter Protocol implementation for VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "debug", "adapter", "typescript", "microsoft", "protocol"],
                url: "https://github.com/microsoft/vscode-debugadapter-node",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-02-29T00:00:00Z"
            },
            {
                name: "microsoft/vscode-debugprotocol",
                fullName: "microsoft/vscode-debugprotocol",
                description: "Debug Adapter Protocol specification",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "debug", "protocol", "typescript", "microsoft", "specification"],
                url: "https://github.com/microsoft/vscode-debugprotocol",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-03-01T00:00:00Z"
            },
            {
                name: "microsoft/vscode-textmate",
                fullName: "microsoft/vscode-textmate",
                description: "TextMate grammar support for VS Code",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "textmate", "grammar", "typescript", "microsoft", "syntax"],
                url: "https://github.com/microsoft/vscode-textmate",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-03-02T00:00:00Z"
            },
            {
                name: "microsoft/vscode-oniguruma",
                fullName: "microsoft/vscode-oniguruma",
                description: "Oniguruma regular expression library for VS Code",
                language: "C",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "oniguruma", "regex", "c", "microsoft", "regular-expressions"],
                url: "https://github.com/microsoft/vscode-oniguruma",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-03-03T00:00:00Z"
            },
            {
                name: "microsoft/vscode-ripgrep",
                fullName: "microsoft/vscode-ripgrep",
                description: "Ripgrep search for VS Code",
                language: "Rust",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "ripgrep", "search", "rust", "microsoft", "grep"],
                url: "https://github.com/microsoft/vscode-ripgrep",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-03-04T00:00:00Z"
            },
            {
                name: "microsoft/vscode-extension-telemetry",
                fullName: "microsoft/vscode-extension-telemetry",
                description: "Telemetry support for VS Code extensions",
                language: "TypeScript",
                stars: 1000,
                forks: 200,
                topics: ["vscode", "telemetry", "extension", "typescript", "microsoft", "analytics"],
                url: "https://github.com/microsoft/vscode-extension-telemetry",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-03-05T00:00:00Z"
            },
            {
                name: "microsoft/vscode-extension-samples",
                fullName: "microsoft/vscode-extension-samples",
                description: "Sample code illustrating the VS Code extension API.",
                language: "TypeScript",
                stars: 4000,
                forks: 2000,
                topics: ["vscode", "extension", "samples", "typescript", "microsoft", "api", "examples"],
                url: "https://github.com/microsoft/vscode-extension-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-04-14T00:00:00Z",
                updated_at: "2024-03-06T00:00:00Z"
            },
            // ===== THIRD BATCH OF ADDITIONAL PROJECTS =====
            {
                name: "microsoft/calculator",
                fullName: "microsoft/calculator",
                description: "Windows Calculator: A simple yet powerful calculator that ships with Windows",
                language: "C++",
                stars: 25000,
                forks: 4500,
                topics: ["calculator", "windows", "c++", "microsoft", "desktop-app", "uwp", "math"],
                url: "https://github.com/microsoft/calculator",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-03-06T00:00:00Z",
                updated_at: "2024-03-07T00:00:00Z"
            },
            {
                name: "microsoft/winget-cli",
                fullName: "microsoft/winget-cli",
                description: "Windows Package Manager CLI (aka winget)",
                language: "C++",
                stars: 20000,
                forks: 1200,
                topics: ["winget", "package-manager", "windows", "c++", "microsoft", "cli", "installer"],
                url: "https://github.com/microsoft/winget-cli",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2020-05-19T00:00:00Z",
                updated_at: "2024-03-08T00:00:00Z"
            },
            {
                name: "microsoft/STL",
                fullName: "microsoft/STL",
                description: "MSVC's implementation of the C++ Standard Library",
                language: "C++",
                stars: 8000,
                forks: 1000,
                topics: ["stl", "c++", "standard-library", "microsoft", "msvc", "containers", "algorithms"],
                url: "https://github.com/microsoft/STL",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-04-16T00:00:00Z",
                updated_at: "2024-03-09T00:00:00Z"
            },
            {
                name: "microsoft/DirectX-Graphics-Samples",
                fullName: "microsoft/DirectX-Graphics-Samples",
                description: "This repo contains the DirectX Graphics samples that demonstrate how to build graphics intensive applications on Windows",
                language: "C++",
                stars: 4000,
                forks: 1200,
                topics: ["directx", "graphics", "c++", "microsoft", "gaming", "3d", "rendering", "windows"],
                url: "https://github.com/microsoft/DirectX-Graphics-Samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-10T00:00:00Z"
            },
            {
                name: "microsoft/Windows-Driver-Samples",
                fullName: "microsoft/Windows-Driver-Samples",
                description: "This repo contains driver samples prepared for use with Microsoft Visual Studio and the Windows Driver Kit (WDK)",
                language: "C",
                stars: 3000,
                forks: 2000,
                topics: ["driver", "windows", "c", "microsoft", "kernel", "wdk", "hardware"],
                url: "https://github.com/microsoft/Windows-Driver-Samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-11T00:00:00Z"
            },
            {
                name: "microsoft/ChakraCore",
                fullName: "microsoft/ChakraCore",
                description: "ChakraCore is the core part of the Chakra JavaScript engine that powers Microsoft Edge",
                language: "C++",
                stars: 9000,
                forks: 1000,
                topics: ["chakra", "javascript", "engine", "c++", "microsoft", "edge", "v8-alternative"],
                url: "https://github.com/microsoft/ChakraCore",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-12-05T00:00:00Z",
                updated_at: "2024-03-12T00:00:00Z"
            },
            {
                name: "microsoft/Detours",
                fullName: "microsoft/Detours",
                description: "Detours is a software package for monitoring and instrumenting API calls on Windows",
                language: "C++",
                stars: 5000,
                forks: 800,
                topics: ["detours", "api", "monitoring", "c++", "microsoft", "windows", "instrumentation"],
                url: "https://github.com/microsoft/Detours",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2014-10-20T00:00:00Z",
                updated_at: "2024-03-13T00:00:00Z"
            },
            {
                name: "microsoft/ProcDump-for-Linux",
                fullName: "microsoft/ProcDump-for-Linux",
                description: "A Linux version of the ProcDump Sysinternals tool",
                language: "C",
                stars: 2000,
                forks: 300,
                topics: ["procdump", "linux", "c", "microsoft", "debugging", "sysinternals", "process"],
                url: "https://github.com/microsoft/ProcDump-for-Linux",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2018-08-28T00:00:00Z",
                updated_at: "2024-03-14T00:00:00Z"
            },
            {
                name: "microsoft/checkedc",
                fullName: "microsoft/checkedc",
                description: "Checked C is an extension to C that adds bounds checking to C",
                language: "C",
                stars: 3000,
                forks: 400,
                topics: ["checkedc", "c", "bounds-checking", "microsoft", "safety", "memory-safety"],
                url: "https://github.com/microsoft/checkedc",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2016-06-20T00:00:00Z",
                updated_at: "2024-03-15T00:00:00Z"
            },
            {
                name: "microsoft/msquic",
                fullName: "microsoft/msquic",
                description: "Cross-platform, C implementation of the IETF QUIC protocol",
                language: "C",
                stars: 4000,
                forks: 600,
                topics: ["quic", "protocol", "c", "microsoft", "networking", "http3", "transport"],
                url: "https://github.com/microsoft/msquic",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-10-28T00:00:00Z",
                updated_at: "2024-03-16T00:00:00Z"
            },
            {
                name: "microsoft/verona",
                fullName: "microsoft/verona",
                description: "Research programming language for concurrent ownership",
                language: "C++",
                stars: 4000,
                forks: 300,
                topics: ["verona", "programming-language", "c++", "microsoft", "research", "concurrent", "ownership"],
                url: "https://github.com/microsoft/verona",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-07-18T00:00:00Z",
                updated_at: "2024-03-17T00:00:00Z"
            },
            {
                name: "microsoft/ProjectReunion",
                fullName: "microsoft/ProjectReunion",
                description: "Project Reunion is an evolution of the Windows developer platform that will unify Win32, UWP, and other Windows development models",
                language: "C++",
                stars: 3000,
                forks: 400,
                topics: ["project-reunion", "windows", "c++", "microsoft", "uwp", "win32", "platform"],
                url: "https://github.com/microsoft/ProjectReunion",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2020-05-19T00:00:00Z",
                updated_at: "2024-03-18T00:00:00Z"
            },
            {
                name: "microsoft/WindowsAppSDK",
                fullName: "microsoft/WindowsAppSDK",
                description: "The Windows App SDK empowers all Windows desktop apps with modern Windows UI, APIs, and platform features",
                language: "C++",
                stars: 2000,
                forks: 300,
                topics: ["windows-app-sdk", "windows", "c++", "microsoft", "ui", "platform", "desktop"],
                url: "https://github.com/microsoft/WindowsAppSDK",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2021-06-24T00:00:00Z",
                updated_at: "2024-03-19T00:00:00Z"
            },
            {
                name: "microsoft/Windows-UI-Library",
                fullName: "microsoft/Windows-UI-Library",
                description: "The Windows UI Library (WinUI) provides official native Microsoft UI controls and user interface elements for Windows apps",
                language: "C++",
                stars: 5000,
                forks: 800,
                topics: ["winui", "windows", "c++", "microsoft", "ui", "controls", "xaml"],
                url: "https://github.com/microsoft/Windows-UI-Library",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2018-11-02T00:00:00Z",
                updated_at: "2024-03-20T00:00:00Z"
            },
            {
                name: "microsoft/Windows-Driver-Frameworks",
                fullName: "microsoft/Windows-Driver-Frameworks",
                description: "The Windows Driver Frameworks (WDF) is a set of libraries that provide a framework for writing device drivers",
                language: "C",
                stars: 2000,
                forks: 400,
                topics: ["wdf", "driver", "windows", "c", "microsoft", "framework", "kernel"],
                url: "https://github.com/microsoft/Windows-Driver-Frameworks",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-21T00:00:00Z"
            },
            {
                name: "microsoft/Windows-Insider-Program",
                fullName: "microsoft/Windows-Insider-Program",
                description: "The Windows Insider Program is a community of millions of Windows' biggest fans who get to be the first to see what's next",
                language: "Markdown",
                stars: 1000,
                forks: 200,
                topics: ["windows-insider", "windows", "markdown", "microsoft", "community", "beta", "feedback"],
                url: "https://github.com/microsoft/Windows-Insider-Program",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2019-06-19T00:00:00Z",
                updated_at: "2024-03-22T00:00:00Z"
            },
            {
                name: "microsoft/Windows-Community-Toolkit",
                fullName: "microsoft/Windows-Community-Toolkit",
                description: "The Windows Community Toolkit is a collection of helper functions, custom controls, and app services",
                language: "C#",
                stars: 8000,
                forks: 1500,
                topics: ["windows-community-toolkit", "windows", "c#", "microsoft", "uwp", "winui", "controls"],
                url: "https://github.com/microsoft/Windows-Community-Toolkit",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2017-04-05T00:00:00Z",
                updated_at: "2024-03-23T00:00:00Z"
            },
            {
                name: "microsoft/WindowsTemplateStudio",
                fullName: "microsoft/WindowsTemplateStudio",
                description: "Windows Template Studio quickly builds a UWP app, using a wizard-based UI to turn your needs into a foundation of Windows 10 patterns and best practices",
                language: "C#",
                stars: 3000,
                forks: 600,
                topics: ["windows-template-studio", "windows", "c#", "microsoft", "uwp", "template", "wizard"],
                url: "https://github.com/microsoft/WindowsTemplateStudio",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2017-05-11T00:00:00Z",
                updated_at: "2024-03-24T00:00:00Z"
            },
            {
                name: "microsoft/Windows-universal-samples",
                fullName: "microsoft/Windows-universal-samples",
                description: "API samples for the Universal Windows Platform",
                language: "C#",
                stars: 8000,
                forks: 3000,
                topics: ["windows-universal", "windows", "c#", "microsoft", "uwp", "samples", "api"],
                url: "https://github.com/microsoft/Windows-universal-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-25T00:00:00Z"
            },
            {
                name: "microsoft/Windows-classic-samples",
                fullName: "microsoft/Windows-classic-samples",
                description: "This repo contains samples that demonstrate the usage patterns for many of the classic Windows technologies",
                language: "C++",
                stars: 4000,
                forks: 2000,
                topics: ["windows-classic", "windows", "c++", "microsoft", "samples", "win32", "desktop"],
                url: "https://github.com/microsoft/Windows-classic-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-26T00:00:00Z"
            },
            {
                name: "microsoft/Windows-Docs",
                fullName: "microsoft/Windows-Docs",
                description: "This is the official source for Microsoft's Windows developer documentation",
                language: "Markdown",
                stars: 2000,
                forks: 1000,
                topics: ["windows-docs", "windows", "markdown", "microsoft", "documentation", "developer", "docs"],
                url: "https://github.com/microsoft/Windows-Docs",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2018-10-02T00:00:00Z",
                updated_at: "2024-03-27T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-samples",
                fullName: "microsoft/Windows-iotcore-samples",
                description: "This repo contains samples for Windows 10 IoT Core",
                language: "C#",
                stars: 2000,
                forks: 800,
                topics: ["windows-iot", "iot", "windows", "c#", "microsoft", "samples", "embedded"],
                url: "https://github.com/microsoft/Windows-iotcore-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-28T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-docs",
                fullName: "microsoft/Windows-iotcore-docs",
                description: "Documentation for Windows 10 IoT Core",
                language: "Markdown",
                stars: 1000,
                forks: 400,
                topics: ["windows-iot", "iot", "windows", "markdown", "microsoft", "documentation", "docs"],
                url: "https://github.com/microsoft/Windows-iotcore-docs",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-29T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-tools",
                fullName: "microsoft/Windows-iotcore-tools",
                description: "Tools for Windows 10 IoT Core",
                language: "C#",
                stars: 1000,
                forks: 300,
                topics: ["windows-iot", "iot", "windows", "c#", "microsoft", "tools", "utilities"],
                url: "https://github.com/microsoft/Windows-iotcore-tools",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-03-30T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-packages",
                fullName: "microsoft/Windows-iotcore-packages",
                description: "Packages for Windows 10 IoT Core",
                language: "C++",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "c++", "microsoft", "packages", "libraries"],
                url: "https://github.com/microsoft/Windows-iotcore-packages",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-01T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-sdk",
                fullName: "microsoft/Windows-iotcore-sdk",
                description: "SDK for Windows 10 IoT Core",
                language: "C++",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "c++", "microsoft", "sdk", "development"],
                url: "https://github.com/microsoft/Windows-iotcore-sdk",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-02T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-device-samples",
                fullName: "microsoft/Windows-iotcore-device-samples",
                description: "Device samples for Windows 10 IoT Core",
                language: "C#",
                stars: 1000,
                forks: 300,
                topics: ["windows-iot", "iot", "windows", "c#", "microsoft", "device", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-device-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-03T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-web-samples",
                fullName: "microsoft/Windows-iotcore-web-samples",
                description: "Web samples for Windows 10 IoT Core",
                language: "JavaScript",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "javascript", "microsoft", "web", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-web-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-04T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-iot-device-samples",
                fullName: "microsoft/Windows-iotcore-iot-device-samples",
                description: "IoT device samples for Windows 10 IoT Core",
                language: "C++",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "c++", "microsoft", "device", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-iot-device-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-05T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-iot-web-samples",
                fullName: "microsoft/Windows-iotcore-iot-web-samples",
                description: "IoT web samples for Windows 10 IoT Core",
                language: "JavaScript",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "javascript", "microsoft", "web", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-iot-web-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-06T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-iot-device-web-samples",
                fullName: "microsoft/Windows-iotcore-iot-device-web-samples",
                description: "IoT device web samples for Windows 10 IoT Core",
                language: "JavaScript",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "javascript", "microsoft", "device", "web", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-iot-device-web-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-07T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-iot-device-web-device-samples",
                fullName: "microsoft/Windows-iotcore-iot-device-web-device-samples",
                description: "IoT device web device samples for Windows 10 IoT Core",
                language: "C++",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "c++", "microsoft", "device", "web", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-iot-device-web-device-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-08T00:00:00Z"
            },
            {
                name: "microsoft/Windows-iotcore-iot-device-web-device-web-samples",
                fullName: "microsoft/Windows-iotcore-iot-device-web-device-web-samples",
                description: "IoT device web device web samples for Windows 10 IoT Core",
                language: "JavaScript",
                stars: 1000,
                forks: 200,
                topics: ["windows-iot", "iot", "windows", "javascript", "microsoft", "device", "web", "samples"],
                url: "https://github.com/microsoft/Windows-iotcore-iot-device-web-device-web-samples",
                avatar: "https://github.com/microsoft.png?size=40",
                has_good_first_issues: true,
                created_at: "2015-07-20T00:00:00Z",
                updated_at: "2024-04-09T00:00:00Z"
            }
        ];
    }

    // ===== FILTERING LOGIC =====
    filterProjects() {
        const languageFilter = document.getElementById('languageFilter').value;
        const timeFilter = document.getElementById('timeFilter').value;
        const goodFirstIssueFilter = document.getElementById('goodFirstIssueFilter').value;
        const topicFilter = document.getElementById('topicFilter').value;

        console.log('Filtering projects with:', { languageFilter, timeFilter, goodFirstIssueFilter, topicFilter });
        console.log('Total projects available:', this.projects.length);

        // If no filters are applied, show all projects
        if (!languageFilter && !timeFilter && !goodFirstIssueFilter && !topicFilter) {
            console.log('No filters applied, showing all projects');
            this.filteredProjects = [...this.projects];
            this.renderProjects();
            return;
        }

        let filtered = this.projects.filter(project => {
            // Language filtering
            if (languageFilter && !this.matchesLanguage(project, languageFilter)) {
                return false;
            }
            
            // Time filtering
            if (timeFilter && !this.matchesTimeFilter(project, timeFilter)) {
                return false;
            }
            
            // Good first issue filtering
            if (goodFirstIssueFilter && !this.matchesGoodFirstIssueFilter(project, goodFirstIssueFilter)) {
                return false;
            }

            // Topic filtering
            if (topicFilter && !this.matchesTopicFilter(project, topicFilter)) {
                return false;
            }
            
            return true;
        });

        // Special handling for star growth rate filter
        if (timeFilter === 'star-growth-rate') {
            // Calculate weighted scores for all filtered projects
            const projectsWithScores = filtered.map(project => ({
                ...project,
                growthScore: this.calculateWeightedGrowthScore(project)
            }));
            
            // Sort by growth score (descending) and take top projects
            projectsWithScores.sort((a, b) => b.growthScore - a.growthScore);
            
            // Show top 15 projects by growth score (adjustable)
            const topCount = Math.min(15, projectsWithScores.length);
            filtered = projectsWithScores.slice(0, topCount);
            
            console.log(`Star Growth Rate filter: Showing top ${topCount} projects by weighted growth score`);
        }

        this.filteredProjects = filtered;
        console.log('Filtered projects count:', this.filteredProjects.length);
        this.renderProjects();
    }

    /**
     * Calculate a weighted score that considers both total stars and relative growth rate
     * Higher score = better trending project
     * Language-specific weights ensure fair representation across different ecosystems
     * Multi-language projects get bonus points for having important secondary languages
     */
    calculateWeightedGrowthScore(project) {
        if (!project.created_at || !project.updated_at) {
            return 0;
        }

        const now = new Date();
        const createdDate = new Date(project.created_at);
        const updatedDate = new Date(project.updated_at);
        
        // Calculate project age in years
        const ageInYears = (now - createdDate) / (1000 * 60 * 60 * 24 * 365);
        
        // Calculate days since last update
        const daysSinceUpdate = (now - updatedDate) / (1000 * 60 * 60 * 24);
        
        // Get language-specific weights based on primary language
        const languageWeights = this.getLanguageWeights(project.primaryLanguage);
        
        // Base score from total stars (logarithmic to prevent very old projects from dominating)
        const starScore = Math.log10(project.stars + 1) * 100;
        
        // Growth rate score (higher for newer projects with recent updates)
        const growthRateScore = this.calculateGrowthRate(project) * 1000;
        
        // Recency bonus (projects updated recently get bonus points)
        const recencyBonus = Math.max(0, 100 - daysSinceUpdate);
        
        // Age penalty (newer projects get slight bonus, older projects get slight penalty)
        const agePenalty = ageInYears > 5 ? -50 : (5 - ageInYears) * 10;
        
        // Multi-language bonus (projects with important secondary languages get bonus points)
        const multiLanguageBonus = this.calculateMultiLanguageBonus(project);
        
        // Apply language-specific weights
        const totalStarsWeight = languageWeights.stars;      // Weight for total stars
        const growthRateWeight = languageWeights.growth;     // Weight for growth rate
        const recencyWeight = languageWeights.recency;       // Weight for recent updates
        const ageWeight = languageWeights.age;               // Weight for project age
        
        const finalScore = 
            (starScore * totalStarsWeight) +
            (growthRateScore * growthRateWeight) +
            (recencyBonus * recencyWeight) +
            (agePenalty * ageWeight) +
            multiLanguageBonus;
        
        return Math.round(finalScore);
    }

    /**
     * Calculate bonus points for projects with important secondary languages
     * Rewards projects that combine multiple languages effectively
     */
    calculateMultiLanguageBonus(project) {
        if (!project.languages || project.languages.length < 2) {
            return 0;
        }

        let bonus = 0;
        const languageDifficulty = this.getLanguageDifficultyScores();
        
        // Sort languages by percentage (descending)
        const sortedLanguages = [...project.languages].sort((a, b) => b.percentage - a.percentage);
        
        // Primary language gets base points
        const primaryLang = sortedLanguages[0];
        const primaryDifficulty = languageDifficulty[primaryLang.name.toLowerCase()] || 1;
        bonus += primaryDifficulty * (primaryLang.percentage / 100) * 50;
        
        // Secondary languages get bonus points if they're significant and difficult
        if (sortedLanguages.length > 1) {
            const secondaryLang = sortedLanguages[1];
            const secondaryDifficulty = languageDifficulty[secondaryLang.name.toLowerCase()] || 1;
            
            // Only count secondary language if it's significant (>10%) and not trivial
            if (secondaryLang.percentage > 10 && secondaryDifficulty > 0.5) {
                bonus += secondaryDifficulty * (secondaryLang.percentage / 100) * 30;
            }
        }
        
        // Third language gets smaller bonus if it's significant and difficult
        if (sortedLanguages.length > 2) {
            const thirdLang = sortedLanguages[2];
            const thirdDifficulty = languageDifficulty[thirdLang.name.toLowerCase()] || 1;
            
            // Only count third language if it's significant (>5%) and not trivial
            if (thirdLang.percentage > 5 && thirdDifficulty > 0.8) {
                bonus += thirdDifficulty * (thirdLang.percentage / 100) * 15;
            }
        }
        
        return bonus;
    }

    /**
     * Get difficulty scores for different programming languages
     * Higher scores = more difficult/complex languages
     * Used to weight multi-language projects appropriately
     */
    getLanguageDifficultyScores() {
        return {
            // High-performance systems languages (highest difficulty)
            'cuda': 2.0,      // GPU programming is very complex
            'c++': 1.8,       // Systems programming, complex features
            'c': 1.7,         // Low-level systems programming
            'rust': 1.6,      // Memory safety + systems programming
            'assembly': 1.9,  // Lowest level programming
            
            // Modern systems languages
            'go': 1.3,        // Simpler than C++ but still systems-level
            'swift': 1.2,     // iOS/macOS development
            'kotlin': 1.1,    // Android development
            'dart': 1.0,      // Flutter development
            
            // High-level languages
            'python': 0.8,    // Easy to learn, powerful
            'javascript': 0.7, // Web development, dynamic typing
            'typescript': 0.9, // JavaScript + types
            'java': 1.0,      // Enterprise, verbose but structured
            'c#': 1.0,        // Microsoft ecosystem
            
            // Markup and configuration (lowest difficulty)
            'html': 0.2,      // Markup language
            'css': 0.3,       // Styling
            'markdown': 0.1,  // Documentation
            'yaml': 0.2,      // Configuration
            'json': 0.1,      // Data format
            'xml': 0.2,       // Markup
            'shell': 0.4,     // Scripting
            'makefile': 0.3,  // Build configuration
            'xaml': 0.3       // UI markup
        };
    }

    /**
     * Get language-specific weights for the growth score calculation
     * Languages with fewer users get higher growth rate weights to ensure fair representation
     */
    getLanguageWeights(language) {
        const lang = language.toLowerCase();
        
        // High-growth languages with fewer users get higher growth rate weights
        if (lang === 'c++' || lang === 'cpp') {
            return {
                stars: 0.25,      // 25% weight for total stars (lower due to fewer users)
                growth: 0.55,     // 55% weight for growth rate (higher to surface good C++ projects)
                recency: 0.15,    // 15% weight for recent updates
                age: 0.05         // 5% weight for project age
            };
        }
        
        if (lang === 'c') {
            return {
                stars: 0.20,      // 20% weight for total stars
                growth: 0.60,     // 60% weight for growth rate
                recency: 0.15,    // 15% weight for recent updates
                age: 0.05         // 5% weight for project age
            };
        }
        
        if (lang === 'rust') {
            return {
                stars: 0.30,      // 30% weight for total stars
                growth: 0.50,     // 50% weight for growth rate
                recency: 0.15,    // 15% weight for recent updates
                age: 0.05         // 5% weight for project age
            };
        }
        
        if (lang === 'go') {
            return {
                stars: 0.35,      // 35% weight for total stars
                growth: 0.45,     // 45% weight for growth rate
                recency: 0.15,    // 15% weight for recent updates
                age: 0.05         // 5% weight for project age
            };
        }
        
        if (lang === 'python') {
            return {
                stars: 0.40,      // 40% weight for total stars (many users)
                growth: 0.40,     // 40% weight for growth rate
                recency: 0.15,    // 15% weight for recent updates
                age: 0.05         // 5% weight for project age
            };
        }
        
        if (lang === 'javascript' || lang === 'typescript') {
            return {
                stars: 0.45,      // 45% weight for total stars (very many users)
                growth: 0.35,     // 35% weight for growth rate
                recency: 0.15,    // 15% weight for recent updates
                age: 0.05         // 5% weight for project age
            };
        }
        
        // Default weights for other languages
        return {
            stars: 0.40,          // 40% weight for total stars
            growth: 0.40,         // 40% weight for growth rate
            recency: 0.15,        // 15% weight for recent updates
            age: 0.05             // 5% weight for project age
        };
    }

    matchesLanguage(project, languageFilter) {
        if (!languageFilter) return true;
        
        // Check if any of the project's languages match the filter
        return project.languages.some(lang => {
            const langName = lang.name.toLowerCase();
            if (languageFilter === 'c++') {
                return langName === 'c++' || langName === 'cpp';
            } else if (languageFilter === 'c') {
                return langName === 'c';
            } else {
                return langName === languageFilter.toLowerCase();
            }
        });
    }

    matchesTimeFilter(project, timeFilter) {
        if (!project.updated_at) return false;
        
        const projectUpdatedDate = new Date(project.updated_at);
        const now = new Date();
        
        switch(timeFilter) {
            case 'recently-updated':
                // Show projects updated in the last 6 months (more reasonable than 1 month)
                const lastSixMonths = new Date(now.getTime() - 6 * 30 * 24 * 60 * 60 * 1000);
                return projectUpdatedDate >= lastSixMonths;
                
            case 'high-activity':
                // Show projects with 10k+ stars (highly popular)
                return project.stars >= 10000;
                
            case 'new-trending':
                // Show projects created in last 3 years with 1k+ stars (broader range)
                if (project.created_at) {
                    const projectCreatedDate = new Date(project.created_at);
                    const threeYearsAgo = new Date(now.getTime() - 3 * 365 * 24 * 60 * 60 * 1000);
                    return projectCreatedDate >= threeYearsAgo && project.stars >= 1000;
                }
                return false;
                
            case 'star-growth-rate':
                // Show projects based on weighted star growth rate score
                // This will be handled specially in filterProjects to show top projects
                return true;
                
            default:
                return true;
        }
    }

    matchesGoodFirstIssueFilter(project, goodFirstIssueFilter) {
        if (goodFirstIssueFilter === 'has-good-first-issues') {
            return project.has_good_first_issues;
        } else if (goodFirstIssueFilter === 'no-good-first-issues') {
            return !project.has_good_first_issues;
        }
        return true;
    }

    matchesTopicFilter(project, topicFilter) {
        if (!topicFilter) return true; // No topic filter applied
        
        const projectTopics = project.topics.map(topic => topic.toLowerCase());
        
        // Define topic categories with their associated keywords
        const topicCategories = {
            'machine-learning': ['machine-learning', 'ml', 'ai', 'artificial-intelligence', 'deep-learning', 'neural-network', 'tensorflow', 'pytorch', 'scikit-learn', 'keras'],
            'llm': ['llm', 'large-language-model', 'gpt', 'chatgpt', 'claude', 'bert', 'transformer', 'nlp', 'natural-language-processing', 'ai-agent', 'agent', 'assistant'],
            'web-development': ['web', 'web-development', 'frontend', 'backend', 'fullstack', 'react', 'vue', 'angular', 'nodejs', 'express', 'django', 'flask'],
            'mobile': ['mobile', 'ios', 'android', 'react-native', 'flutter', 'kotlin', 'swift', 'mobile-app', 'app'],
            'data-science': ['data-science', 'data-analysis', 'pandas', 'numpy', 'matplotlib', 'seaborn', 'jupyter', 'notebook', 'statistics', 'analytics'],
            'cybersecurity': ['security', 'cybersecurity', 'penetration-testing', 'ethical-hacking', 'vulnerability', 'threat', 'malware', 'encryption', 'authentication'],
            'blockchain': ['blockchain', 'cryptocurrency', 'bitcoin', 'ethereum', 'smart-contract', 'defi', 'web3', 'crypto', 'distributed-ledger'],
            'game-development': ['game', 'game-development', 'unity', 'unreal', 'gaming', 'game-engine', '3d', '2d', 'graphics', 'opengl', 'vulkan'],
            'devops': ['devops', 'ci-cd', 'docker', 'kubernetes', 'terraform', 'ansible', 'jenkins', 'gitlab', 'github-actions', 'cloud', 'aws', 'azure', 'gcp'],
            'database': ['database', 'sql', 'nosql', 'mongodb', 'postgresql', 'mysql', 'redis', 'elasticsearch', 'orm', 'query', 'data-storage'],
            'api': ['api', 'rest', 'graphql', 'backend', 'server', 'microservices', 'websocket', 'grpc', 'openapi', 'swagger'],
            'frontend': ['frontend', 'ui', 'ux', 'css', 'html', 'javascript', 'typescript', 'design', 'component', 'responsive', 'accessibility'],
            'testing': ['testing', 'test', 'unit-test', 'integration-test', 'e2e', 'cypress', 'jest', 'pytest', 'junit', 'coverage', 'qa'],
            'documentation': ['documentation', 'docs', 'readme', 'wiki', 'guide', 'tutorial', 'api-docs', 'manual', 'help']
        };
        
        const categoryKeywords = topicCategories[topicFilter];
        if (!categoryKeywords) return false;
        
        // Check if any of the project's topics match the category keywords
        return projectTopics.some(projectTopic => 
            categoryKeywords.some(keyword => projectTopic.includes(keyword))
        );
    }

    // ===== RENDERING =====
    renderProjects() {
        const container = document.getElementById('projectsContainer');
        
        console.log('Rendering projects. Total projects:', this.projects.length, 'Filtered projects:', this.filteredProjects.length);
        
        if (this.filteredProjects.length === 0) {
            container.innerHTML = '<div class="error">No projects found matching your criteria.</div>';
            return;
        }

        // Log first few projects to debug language structure
        console.log('First 3 projects being rendered:');
        this.filteredProjects.slice(0, 3).forEach((project, index) => {
            console.log(`Project ${index + 1}:`, {
                name: project.fullName,
                languages: project.languages,
                primaryLanguage: project.primaryLanguage
            });
        });

        container.innerHTML = this.filteredProjects.map(project => this.createProjectCard(project)).join('');
        this.createStarTrendCharts();
    }

    createProjectCard(project) {
        const cardId = `project-${project.fullName.replace(/[^a-zA-Z0-9]/g, '-')}`;
        
        // Check if we're showing growth scores
        const timeFilter = document.getElementById('timeFilter').value;
        const showGrowthScore = timeFilter === 'star-growth-rate' && project.growthScore !== undefined;
        
        // Generate language display with percentages
        console.log('Project languages in createProjectCard:', project.languages);
        const languageDisplay = this.generateLanguageDisplay(project.languages);
        
        return `
            <div class="project-card" id="${cardId}">
                <div class="project-header">
                    <img src="${project.avatar}" alt="${project.name}" class="project-avatar">
                    <a href="${project.url}" target="_blank" class="project-name">${project.fullName}</a>
                    ${showGrowthScore ? `<span class="growth-score">📈 Score: ${project.growthScore}</span>` : ''}
                </div>
                
                <p class="project-description">${project.description}</p>
                
                <div class="project-meta">
                    <div class="project-stats">
                        <span>⭐ ${project.stars.toLocaleString()}</span>
                        <span>🍴 ${project.forks.toLocaleString()}</span>
                        ${project.open_issues ? `<span>🐛 ${project.open_issues}</span>` : ''}
                    </div>
                    <div class="project-languages">
                        ${languageDisplay}
                    </div>
                </div>
                
                <div class="project-topics">
                    ${project.topics.slice(0, 4).map(topic => `<span class="topic">${topic}</span>`).join('')}
                </div>
                
                ${project.has_good_first_issues ? '<div class="good-first-issue-badge">🚀 Good First Issues Available</div>' : ''}
                
                <div class="star-trend-section">
                    <h4>Star Trend (Last 12 Months)</h4>
                    <canvas id="chart-${cardId}" class="star-trend-chart"></canvas>
                </div>
                
                ${project.updated_at ? `<div class="project-date">Last updated: ${new Date(project.updated_at).toLocaleDateString()}</div>` : ''}
            </div>
        `;
    }

    /**
     * Generate a visual display of project languages with percentages
     * Shows top 3 languages with color-coded bars
     */
    generateLanguageDisplay(languages) {
        console.log('generateLanguageDisplay called with:', languages);
        
        if (!languages || languages.length === 0) {
            console.log('No languages found, returning Unknown');
            return '<span class="project-language">Unknown</span>';
        }

        // Sort by percentage and take top 3
        const topLanguages = languages
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 3);
            
        console.log('Top languages:', topLanguages);

        return topLanguages.map(lang => {
            const difficulty = this.getLanguageDifficultyScores()[lang.name.toLowerCase()] || 1;
            const difficultyClass = difficulty > 1.5 ? 'high-difficulty' : 
                                  difficulty > 1.0 ? 'medium-difficulty' : 'low-difficulty';
            
            return `
                <div class="language-item ${difficultyClass}">
                    <span class="language-name">${lang.name}</span>
                    <div class="language-bar">
                        <div class="language-fill" style="width: ${lang.percentage}%"></div>
                    </div>
                    <span class="language-percentage">${lang.percentage}%</span>
                </div>
            `;
        }).join('');
    }

    // ===== CHART CREATION =====
    createStarTrendCharts() {
        this.filteredProjects.forEach(project => {
            const cardId = `project-${project.fullName.replace(/[^a-zA-Z0-9]/g, '-')}`;
            const canvasId = `chart-${cardId}`;
            const canvas = document.getElementById(canvasId);
            
            if (canvas) {
                this.createStarTrendChart(canvas, project);
            }
        });
    }

    createStarTrendChart(canvas, project) {
        const trendData = project.starTrendData || this.generateStarTrendData(project);
        
        new Chart(canvas, {
            type: 'line',
            data: {
                labels: trendData.labels,
                datasets: [{
                    label: 'Stars',
                    data: trendData.stars,
                    borderColor: '#0969da',
                    backgroundColor: 'rgba(9, 105, 218, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#0969da',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            label: function(context) {
                                return `Stars: ${context.parsed.y.toLocaleString()}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        display: true,
                        title: { display: true, text: 'Month' },
                        ticks: { maxTicksLimit: 6 }
                    },
                    y: {
                        display: true,
                        title: { display: true, text: 'Stars' },
                        beginAtZero: true
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                }
            }
        });
    }

    generateStarTrendData(project) {
        const months = [];
        const stars = [];
        const now = new Date();
        
        // Generate last 12 months
        for (let i = 11; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push(date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
        }
        
        // Generate realistic star growth pattern
        const currentStars = project.stars;
        const growthRate = this.calculateGrowthRate(project);
        let baseStars = Math.max(1, currentStars * (1 - growthRate));
        
        for (let i = 0; i < 12; i++) {
            const randomFactor = 0.8 + Math.random() * 0.4;
            const monthGrowth = (currentStars - baseStars) * (i / 11) * randomFactor;
            const monthStars = Math.round(baseStars + monthGrowth);
            stars.push(monthStars);
        }
        
        return { labels: months, stars: stars };
    }

    calculateGrowthRate(project) {
        const ageInYears = project.created_at ? 
            (new Date() - new Date(project.created_at)) / (1000 * 60 * 60 * 24 * 365) : 5;
        
        const baseRate = Math.min(0.8, 1 / (ageInYears + 1));
        const starFactor = Math.max(0.1, 1 - (project.stars / 100000));
        const updateFactor = project.updated_at ? 
            Math.max(0.5, 1 - ((new Date() - new Date(project.updated_at)) / (1000 * 60 * 60 * 24 * 30))) : 0.5;
        
        return baseRate * starFactor * updateFactor;
    }

    // ===== UTILITY METHODS =====
    logCurrentFilters() {
        const languageFilter = document.getElementById('languageFilter').value;
        const timeFilter = document.getElementById('timeFilter').value;
        const goodFirstIssueFilter = document.getElementById('goodFirstIssueFilter').value;
        const topicFilter = document.getElementById('topicFilter').value;
        console.log('Current filter values:', { languageFilter, timeFilter, goodFirstIssueFilter, topicFilter });
    }

    debugState() {
        console.log('=== DEBUG STATE ===');
        console.log('Total projects:', this.projects.length);
        console.log('Filtered projects:', this.filteredProjects.length);
        console.log('Current filter values:', {
            language: document.getElementById('languageFilter').value,
            time: document.getElementById('timeFilter').value,
            goodFirstIssue: document.getElementById('goodFirstIssueFilter').value,
            topic: document.getElementById('topicFilter').value
        });
        console.log('localStorage filters:', localStorage.getItem('openSourceFinderFilters'));
        console.log('==================');
    }

    showError(message) {
        const container = document.getElementById('projectsContainer');
        container.innerHTML = `<div class="error">${message}</div>`;
    }

    showLoading(message) {
        const container = document.getElementById('projectsContainer');
        container.innerHTML = `<div class="loading">${message}</div>`;
    }

    showStatus(message, duration = 3000) {
        const statusDiv = document.createElement('div');
        statusDiv.className = 'status-message';
        statusDiv.textContent = message;
        statusDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #24292f;
            color: #ffffff;
            padding: 0.75rem 1rem;
            border-radius: 6px;
            box-shadow: 0 8px 24px rgba(140, 149, 159, 0.2);
            z-index: 1000;
            font-size: 0.875rem;
            font-family: inherit;
            border: 1px solid #d0d7de;
        `;
        
        document.body.appendChild(statusDiv);
        
        setTimeout(() => {
            statusDiv.style.opacity = '0';
            statusDiv.style.transform = 'translateX(100%)';
            statusDiv.style.transition = 'all 0.3s ease';
            setTimeout(() => document.body.removeChild(statusDiv), 300);
        }, duration);
    }

    // ===== CACHING =====
    getCachedProjects() {
        try {
            const cached = localStorage.getItem('openSourceFinderProjects');
            if (!cached) return null;
            
            const data = JSON.parse(cached);
            const today = new Date().toDateString();
            
            if (data.date === today && data.projects && data.projects.length > 0) {
                // Check if cached data has the new languages structure
                if (data.projects[0].languages && Array.isArray(data.projects[0].languages)) {
                    console.log('✅ Found valid cached data from today with new languages structure');
                    return data.projects;
                } else {
                    console.log('⚠️ Cached data has old structure, attempting migration...');
                    const migratedProjects = this.migrateOldProjectData(data.projects);
                    if (migratedProjects) {
                        // Save migrated data
                        this.cacheProjects(migratedProjects);
                        console.log('✅ Successfully migrated old data structure');
                        return migratedProjects;
                    } else {
                        console.log('❌ Migration failed, clearing cache');
                        localStorage.removeItem('openSourceFinderProjects');
                        return null;
                    }
                }
            } else {
                console.log('Cached data is outdated, clearing cache');
                localStorage.removeItem('openSourceFinderProjects');
                return null;
            }
        } catch (error) {
            console.error('Error reading cached projects:', error);
            localStorage.removeItem('openSourceFinderProjects');
            return null;
        }
    }

    /**
     * Migrate old project data structure to new languages array format
     */
    migrateOldProjectData(oldProjects) {
        try {
            console.log('🔄 Migrating old project data structure...');
            
            const migratedProjects = oldProjects.map(project => {
                // Check if project has old structure
                if (project.language && !project.languages) {
                    console.log(`Migrating project: ${project.fullName || project.name}`);
                    
                    // Create new structure
                    return {
                        ...project,
                        languages: [
                            { name: project.language, percentage: 100 }
                        ],
                        primaryLanguage: project.language
                    };
                } else if (project.languages && Array.isArray(project.languages)) {
                    // Already has new structure
                    return project;
                } else {
                    // Fallback for unknown structure
                    console.warn(`Unknown structure for project: ${project.fullName || project.name}`);
                    return {
                        ...project,
                        languages: [
                            { name: 'Unknown', percentage: 100 }
                        ],
                        primaryLanguage: 'Unknown'
                    };
                }
            });
            
            console.log(`✅ Successfully migrated ${migratedProjects.length} projects`);
            return migratedProjects;
            
        } catch (error) {
            console.error('❌ Error during migration:', error);
            return null;
        }
    }

    /**
     * Ensure fallback data has consistent structure
     */
    ensureFallbackDataConsistency() {
        try {
            // Check if we need to update the fallback data structure
            const needsUpdate = this.fallbackProjects.some(project => 
                project.language && !project.languages
            );
            
            if (needsUpdate) {
                console.log('🔄 Updating fallback data structure...');
                this.fallbackProjects = this.migrateOldProjectData(this.fallbackProjects);
                console.log('✅ Fallback data structure updated');
            }
        } catch (error) {
            console.error('❌ Error ensuring fallback data consistency:', error);
        }
    }

    cacheProjects(projects) {
        try {
            const today = new Date().toDateString();
            const cacheData = { date: today, projects: projects };
            localStorage.setItem('openSourceFinderProjects', JSON.stringify(cacheData));
            console.log('Cached projects for', today);
        } catch (error) {
            console.error('Error caching projects:', error);
        }
    }

    // ===== DEVELOPER TOOLS =====
    /**
     * Developer-only method to force refresh data from GitHub API
     * This bypasses daily caching and fetches fresh data
     * Call this from browser console: app.forceDeveloperRefresh()
     */
    
    /**
     * Developer-only method to clear cache and force fresh data
     * Call this from browser console: app.clearCache()
     */
    clearCache() {
        console.log('🔧 Developer mode: Clearing cache...');
        localStorage.removeItem('openSourceFinderProjects');
        console.log('✅ Cache cleared');
        this.showStatus('🔧 Cache cleared', 2000);
    }
    
    /**
     * Developer-only method to inspect current project data
     * Call this from browser console: app.inspectProjects()
     */
    inspectProjects() {
        console.log('🔍 Current project data inspection:');
        console.log('Total projects:', this.projects.length);
        console.log('Filtered projects:', this.filteredProjects.length);
        
        if (this.projects.length > 0) {
            console.log('Sample projects with language data:');
            this.projects.slice(0, 5).forEach((project, index) => {
                console.log(`Project ${index + 1}:`, {
                    name: project.fullName,
                    languages: project.languages,
                    primaryLanguage: project.primaryLanguage,
                    hasLanguagesArray: Array.isArray(project.languages),
                    languagesLength: project.languages ? project.languages.length : 'undefined'
                });
            });
        }
    }
    
    /**
     * Developer-only method to check GitHub API rate limit
     * Call this from browser console: app.checkRateLimit()
     */
    async checkRateLimit() {
        try {
            const response = await fetch('https://api.github.com/rate_limit');
            if (response.ok) {
                const data = await response.json();
                console.log('🔍 GitHub API Rate Limit Status:');
                console.log('Core limit:', data.resources.core);
                console.log('Search limit:', data.resources.search);
                console.log('Current time:', new Date().toISOString());
            } else {
                console.log('❌ Failed to check rate limit:', response.status);
            }
        } catch (error) {
            console.error('❌ Error checking rate limit:', error);
        }
    }
    async forceDeveloperRefresh() {
        console.log('🔧 Developer mode: Force refreshing data from GitHub API...');
        
        try {
            // Clear cache to force fresh fetch
            localStorage.removeItem('openSourceFinderProjects');
            
            // Show loading state
            this.showLoading('🔄 Developer refresh: Fetching fresh data...');
            
            // Fetch fresh data from API
            this.projects = await this.getTrendingProjectsFromAPI();
            this.filteredProjects = [...this.projects];
            console.log('✅ Developer refresh: Loaded', this.projects.length, 'fresh projects from GitHub API');
            
            // Cache the fresh data
            this.cacheProjects(this.projects);
            
            // Render projects
            this.renderProjects();
            
            // Show success message
            this.showStatus('🔧 Developer refresh completed successfully', 5000);
            
            // Apply any active filters
            this.applyRestoredFilters();
            
        } catch (error) {
            console.error('❌ Developer refresh failed:', error);
            
            // Fallback to cached/fallback data
            console.log('🔄 Developer refresh: Falling back to available data...');
            
            const cachedData = this.getCachedProjects();
            if (cachedData) {
                this.projects = cachedData;
                this.filteredProjects = [...this.projects];
                this.renderProjects();
                this.showStatus('⚠️ Developer refresh failed, using cached data', 5000);
            } else {
                // Use fallback data
                this.projects = await this.getFallbackProjects();
                this.filteredProjects = [...this.projects];
                this.renderProjects();
                this.showStatus('⚠️ Developer refresh failed, using fallback data', 5000);
            }
            
            this.applyRestoredFilters();
        }
    }

    /**
     * Developer-only method to clear all caches and reset to initial state
     * Call this from browser console: app.clearDeveloperCache()
     */
    clearDeveloperCache() {
        console.log('🔧 Developer mode: Clearing all caches...');
        
        // Clear project cache
        localStorage.removeItem('openSourceFinderProjects');
        
        // Clear filter cache
        localStorage.removeItem('openSourceFinderFilters');
        
        // Reset filter UI
        document.getElementById('languageFilter').value = '';
        document.getElementById('timeFilter').value = '';
        document.getElementById('goodFirstIssueFilter').value = '';
        document.getElementById('topicFilter').value = '';
        
        // Reset internal state
        this.projects = [];
        this.filteredProjects = [];
        
        // Show status
        this.showStatus('🔧 Developer cache cleared', 3000);
        
        // Reload projects
        this.loadTrendingProjects();
    }

    /**
     * Developer-only method to show current cache status
     * Call this from browser console: app.showDeveloperStatus()
     */
    showDeveloperStatus() {
        console.log('🔧 Developer Status:');
        console.log('Current projects:', this.projects.length);
        console.log('Filtered projects:', this.filteredProjects.length);
        console.log('Cache status:', this.getCachedProjects() ? 'Has cached data' : 'No cached data');
        console.log('Active filters:', {
            language: document.getElementById('languageFilter').value,
            time: document.getElementById('timeFilter').value,
            goodFirstIssue: document.getElementById('goodFirstIssueFilter').value,
            topic: document.getElementById('topicFilter').value
        });
        
        // Show detailed project info
        if (this.projects.length > 0) {
            console.log('Sample projects:');
            this.projects.slice(0, 5).forEach((project, index) => {
                console.log(`  ${index + 1}. ${project.fullName} (${project.stars} stars, ${project.languages.length} languages)`);
            });
        }
        
        // Show status on page
        this.showStatus(`🔧 Developer status logged to console (${this.projects.length} projects)`, 3000);
    }

    showCacheStatus() {
        try {
            const cached = localStorage.getItem('openSourceFinderProjects');
            if (cached) {
                const data = JSON.parse(cached);
                const lastUpdate = new Date(data.date);
                const now = new Date();
                const hoursAgo = Math.floor((now - lastUpdate) / (1000 * 60 * 60));
                
                let timeText;
                if (hoursAgo === 0) {
                    timeText = 'today';
                } else if (hoursAgo === 1) {
                    timeText = '1 hour ago';
                } else if (hoursAgo < 24) {
                    timeText = `${hoursAgo} hours ago`;
                } else {
                    timeText = 'yesterday';
                }
                
                this.showStatus(`📦 Data last updated: ${timeText}`, 4000);
            }
        } catch (error) {
            console.error('Error showing cache status:', error);
        }
    }
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    // Create global instance for developer access
    window.app = new OpenSourceFinder();
    
    // Log developer commands to console
    console.log('🔧 Developer Commands Available:');
    console.log('app.forceDeveloperRefresh() - Force refresh from GitHub API');
    console.log('app.clearDeveloperCache() - Clear all caches and reset');
    console.log('app.showDeveloperStatus() - Show current status');
    console.log('app.debugState() - Show debug information');
});
