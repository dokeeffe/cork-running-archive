let allData = [];
let races = new Map();
let runners = new Map();
let raceStats = new Map();
let raceCategories = new Map();
let raceCounties = new Map();
let raceTimeBins = new Map();
let racePaceBins = new Map();

// Parse CSV helper function
function parseCSV(text) {
    // Handle different line endings (Windows \r\n, Unix \n, Mac \r)
    const lines = text.trim().split(/\r?\n/);
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];

    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue; // Skip empty lines
        const values = lines[i].split(',').map(v => v.trim());
        const row = {};
        headers.forEach((header, index) => {
            row[header] = values[index] || '';
        });
        data.push(row);
    }

    return data;
}

// Load and parse all data files
async function loadData() {
    try {
        // Load all files in parallel
        const [resultsResp, statsResp, categoriesResp, countiesResp, timeBinsResp, paceBinsResp] = await Promise.all([
            fetch('bulk.psv'),
            fetch('race_stats.csv'),
            fetch('race_categories.csv'),
            fetch('race_counties.csv'),
            fetch('race_time_bins.csv'),
            fetch('race_pace_bins.csv')
        ]);

        const [resultsText, statsText, categoriesText, countiesText, timeBinsText, paceBinsText] = await Promise.all([
            resultsResp.text(),
            statsResp.text(),
            categoriesResp.text(),
            countiesResp.text(),
            timeBinsResp.text(),
            paceBinsResp.text()
        ]);

        // Parse results PSV
        const lines = resultsText.trim().split('\n');
        allData = lines.map(line => {
            const parts = line.split('\t');
            return {
                raceName: parts[0],
                distance: parts[1],
                date: parts[2],
                unknown1: parts[3],
                unknown2: parts[4],
                firstName: parts[5],
                lastName: parts[6],
                category: parts[7],
                county: parts[8],
                position: parts[9],
                time: parts[10]
            };
        });

        // Group by races
        allData.forEach(entry => {
            const raceKey = `${entry.raceName}|${entry.date}`;
            if (!races.has(raceKey)) {
                races.set(raceKey, {
                    name: entry.raceName,
                    date: entry.date,
                    distance: entry.distance,
                    results: []
                });
            }
            races.get(raceKey).results.push(entry);
        });

        // Group by runners
        allData.forEach(entry => {
            const runnerName = `${entry.firstName} ${entry.lastName}`;
            if (!runners.has(runnerName)) {
                runners.set(runnerName, []);
            }
            runners.get(runnerName).push(entry);
        });

        // Parse and store analytics CSVs
        const stats = parseCSV(statsText);
        stats.forEach(row => {
            raceStats.set(row.race_key, row);
        });

        const categories = parseCSV(categoriesText);
        categories.forEach(row => {
            if (!raceCategories.has(row.race_key)) {
                raceCategories.set(row.race_key, []);
            }
            raceCategories.get(row.race_key).push({
                category: row.category,
                count: parseInt(row.count)
            });
        });

        const counties = parseCSV(countiesText);
        counties.forEach(row => {
            if (!raceCounties.has(row.race_key)) {
                raceCounties.set(row.race_key, []);
            }
            raceCounties.get(row.race_key).push({
                county: row.county,
                count: parseInt(row.count)
            });
        });

        const timeBins = parseCSV(timeBinsText);
        timeBins.forEach(row => {
            if (!raceTimeBins.has(row.race_key)) {
                raceTimeBins.set(row.race_key, []);
            }
            raceTimeBins.get(row.race_key).push({
                bin: row.bin_label,
                count: parseInt(row.count)
            });
        });

        const paceBins = parseCSV(paceBinsText);
        paceBins.forEach(row => {
            if (!racePaceBins.has(row.race_key)) {
                racePaceBins.set(row.race_key, []);
            }
            racePaceBins.get(row.race_key).push({
                bin: row.bin_label,
                count: parseInt(row.count)
            });
        });

        displayRaceList();
    } catch (error) {
        console.error('Error loading data:', error);
        document.getElementById('raceList').innerHTML = '<p class="no-results">Error loading data</p>';
    }
}

// Display list of all races
function displayRaceList() {
    const raceList = document.getElementById('raceList');

    // Sort races by date (oldest first)
    const sortedRaces = Array.from(races.values()).sort((a, b) => {
        return new Date(a.date) - new Date(b.date);
    });

    if (sortedRaces.length === 0) {
        raceList.innerHTML = '<p class="no-results">No races found</p>';
        return;
    }

    raceList.innerHTML = sortedRaces.map(race => {
        const escapedName = race.name.replace(/'/g, "\\'");
        return `
        <div class="race-card" onclick="showRaceDetail('${escapedName}', '${race.date}')">
            <div class="race-card-title">${race.name}</div>
            <div class="race-card-meta">
                <span>📅 ${formatDate(race.date)}</span>
                <span>📏 ${race.distance} miles</span>
                <span>👥 ${race.results.length} runners</span>
            </div>
        </div>
        `;
    }).join('');
}

// Format date to readable format
function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

// Get pre-computed analytics for a race
function getRaceAnalytics(raceKey) {
    const stats = raceStats.get(raceKey) || {};
    const categories = raceCategories.get(raceKey) || [];
    const counties = raceCounties.get(raceKey) || [];
    const timeBins = raceTimeBins.get(raceKey) || [];
    const paceBins = racePaceBins.get(raceKey) || [];

    // Convert categories array to object for chart compatibility
    const categoryDist = {};
    categories.forEach(c => {
        categoryDist[c.category] = c.count;
    });

    // Convert counties array to object
    const countyDist = {};
    counties.forEach(c => {
        countyDist[c.county] = c.count;
    });

    // Convert time bins array to object
    const timeBinsObj = {};
    timeBins.forEach(t => {
        timeBinsObj[t.bin] = t.count;
    });

    // Convert pace bins array to object
    const paceBinsObj = {};
    paceBins.forEach(p => {
        paceBinsObj[p.bin] = p.count;
    });

    return {
        avgTime: stats.avg_time || '00:00:00',
        medianTime: stats.median_time || '00:00:00',
        avgPace: stats.avg_pace || '0:00',
        uniqueCounties: stats.unique_counties || 0,
        categoryDist,
        countyDist,
        timeBins: timeBinsObj,
        paceBins: paceBinsObj
    };
}

// Create charts
function createCharts(race, analytics) {
    // Time distribution chart
    const timeCtx = document.getElementById('timeDistChart');
    if (timeCtx) {
        new Chart(timeCtx, {
            type: 'bar',
            data: {
                labels: Object.keys(analytics.timeBins),
                datasets: [{
                    label: 'Number of Runners',
                    data: Object.values(analytics.timeBins),
                    backgroundColor: 'rgba(102, 126, 234, 0.6)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    }
                }
            }
        });
    }

    // Category chart
    const categoryCtx = document.getElementById('categoryChart');
    if (categoryCtx) {
        const colors = [
            'rgba(102, 126, 234, 0.8)',
            'rgba(118, 75, 162, 0.8)',
            'rgba(237, 100, 166, 0.8)',
            'rgba(255, 154, 158, 0.8)',
            'rgba(250, 208, 196, 0.8)',
            'rgba(165, 177, 194, 0.8)',
            'rgba(134, 142, 150, 0.8)'
        ];

        new Chart(categoryCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(analytics.categoryDist),
                datasets: [{
                    data: Object.values(analytics.categoryDist),
                    backgroundColor: colors
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    // County chart (top 10)
    const countyCtx = document.getElementById('countyChart');
    if (countyCtx) {
        const sortedCounties = Object.entries(analytics.countyDist)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);

        new Chart(countyCtx, {
            type: 'bar',
            data: {
                labels: sortedCounties.map(c => c[0]),
                datasets: [{
                    label: 'Number of Runners',
                    data: sortedCounties.map(c => c[1]),
                    backgroundColor: 'rgba(118, 75, 162, 0.6)',
                    borderColor: 'rgba(118, 75, 162, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                indexAxis: 'y',
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    }
                }
            }
        });
    }

    // Pace distribution chart
    const paceCtx = document.getElementById('paceChart');
    if (paceCtx) {
        new Chart(paceCtx, {
            type: 'line',
            data: {
                labels: Object.keys(analytics.paceBins),
                datasets: [{
                    label: 'Number of Runners',
                    data: Object.values(analytics.paceBins),
                    backgroundColor: 'rgba(237, 100, 166, 0.2)',
                    borderColor: 'rgba(237, 100, 166, 1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    }
                }
            }
        });
    }
}

// Show race detail view
function showRaceDetail(raceName, date) {
    const raceKey = `${raceName}|${date}`;
    const race = races.get(raceKey);

    if (!race) return;

    document.getElementById('raceListView').classList.add('hidden');
    document.getElementById('searchResultsView').classList.add('hidden');
    document.getElementById('raceDetailView').classList.remove('hidden');

    // Get pre-computed analytics
    const analytics = getRaceAnalytics(raceKey);

    const raceDetail = document.getElementById('raceDetail');
    raceDetail.innerHTML = `
        <div class="race-detail-header">
            <div class="race-detail-title">${race.name}</div>
            <div class="race-detail-meta">
                📅 ${formatDate(race.date)} | 📏 ${race.distance} miles | 👥 ${race.results.length} runners
            </div>
        </div>

        <div class="analytics-section">
            <div class="analytics-header">
                📊 Race Analytics
            </div>

            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-value">${analytics.avgTime}</div>
                    <div class="stat-label">Avg Time</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${analytics.medianTime}</div>
                    <div class="stat-label">Median Time</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${analytics.avgPace}</div>
                    <div class="stat-label">Avg Pace/Mile</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${analytics.uniqueCounties}</div>
                    <div class="stat-label">Counties</div>
                </div>
            </div>

            <div class="charts-grid">
                <div class="chart-container">
                    <div class="chart-title">Finish Time Distribution</div>
                    <canvas id="timeDistChart"></canvas>
                </div>
                <div class="chart-container">
                    <div class="chart-title">Category Breakdown</div>
                    <canvas id="categoryChart"></canvas>
                </div>
                <div class="chart-container">
                    <div class="chart-title">Top 10 Counties</div>
                    <canvas id="countyChart"></canvas>
                </div>
                <div class="chart-container">
                    <div class="chart-title">Pace Distribution</div>
                    <canvas id="paceChart"></canvas>
                </div>
            </div>
        </div>

        <div class="race-detail-header" style="margin-top: 30px;">
            <h3>Full Results</h3>
        </div>
        <table class="results-table">
            <thead>
                <tr>
                    <th>Pos</th>
                    <th>Name</th>
                    <th>Category</th>
                    <th>County</th>
                    <th>Time</th>
                </tr>
            </thead>
            <tbody>
                ${race.results.map(result => {
                    const runnerName = `${result.firstName} ${result.lastName}`;
                    const escapedName = runnerName.replace(/'/g, "\\'");
                    return `
                    <tr>
                        <td>${result.position}</td>
                        <td><a href="#" onclick="searchRunner('${escapedName}'); return false;">${runnerName}</a></td>
                        <td>${result.category || '-'}</td>
                        <td>${result.county || '-'}</td>
                        <td>${result.time}</td>
                    </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;

    // Create charts after DOM is updated
    setTimeout(() => createCharts(race, analytics), 100);
}

// Show runner results
function showRunnerResults(runnerName) {
    const runnerRaces = runners.get(runnerName);

    if (!runnerRaces) return;

    document.getElementById('raceListView').classList.add('hidden');
    document.getElementById('raceDetailView').classList.remove('hidden');

    // Sort runner's races by date (most recent first)
    const sortedRaces = [...runnerRaces].sort((a, b) => {
        return new Date(b.date) - new Date(a.date);
    });

    const raceDetail = document.getElementById('raceDetail');
    raceDetail.innerHTML = `
        <div class="runner-results">
            <div class="runner-name">${runnerName}</div>
            <div class="race-detail-meta" style="margin-bottom: 20px;">
                🏃 ${runnerRaces.length} race${runnerRaces.length !== 1 ? 's' : ''}
            </div>
            ${sortedRaces.map(race => {
                const escapedRaceName = race.raceName.replace(/'/g, "\\'");
                return `
                <div class="runner-race" onclick="showRaceDetail('${escapedRaceName}', '${race.date}')">
                    <div class="runner-race-name">${race.raceName}</div>
                    <div class="runner-race-details">
                        📅 ${formatDate(race.date)} |
                        Position: ${race.position} |
                        Time: ${race.time} |
                        Category: ${race.category || '-'}
                    </div>
                </div>
                `;
            }).join('')}
        </div>
    `;
}

// Search functionality
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');

searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();

    if (query.length < 2) {
        searchResults.classList.remove('active');
        return;
    }

    // Search for races and runners
    const raceMatches = Array.from(races.values())
        .filter(race => race.name.toLowerCase().includes(query))
        .slice(0, 5);

    const runnerMatches = Array.from(runners.keys())
        .filter(name => name.toLowerCase().includes(query))
        .slice(0, 5);

    if (raceMatches.length === 0 && runnerMatches.length === 0) {
        searchResults.innerHTML = '<div class="search-result-item"><div class="result-title">No results found</div></div>';
        searchResults.classList.add('active');
        return;
    }

    let html = '';

    // Add race results
    if (raceMatches.length > 0) {
        html += raceMatches.map(race => {
            const escapedName = race.name.replace(/'/g, "\\'");
            return `
            <div class="search-result-item" onclick="showRaceDetail('${escapedName}', '${race.date}'); clearSearch();">
                <div class="result-type">Race</div>
                <div class="result-title">${highlightMatch(race.name, query)}</div>
                <div class="result-meta">${formatDate(race.date)} • ${race.distance} miles • ${race.results.length} runners</div>
            </div>
            `;
        }).join('');
    }

    // Add runner results
    if (runnerMatches.length > 0) {
        html += runnerMatches.map(name => {
            const races = runners.get(name);
            const escapedName = name.replace(/'/g, "\\'");
            return `
                <div class="search-result-item" onclick="showRunnerResults('${escapedName}'); clearSearch();">
                    <div class="result-type">Runner</div>
                    <div class="result-title">${highlightMatch(name, query)}</div>
                    <div class="result-meta">${races.length} race${races.length !== 1 ? 's' : ''}</div>
                </div>
            `;
        }).join('');
    }

    searchResults.innerHTML = html;
    searchResults.classList.add('active');
});

// Highlight matching text
function highlightMatch(text, query) {
    const regex = new RegExp(`(${query})`, 'gi');
    return text.replace(regex, '<strong>$1</strong>');
}

// Clear search
function clearSearch() {
    searchInput.value = '';
    searchResults.classList.remove('active');
}

// Search for a specific runner (called from race detail links)
function searchRunner(runnerName) {
    showRunnerResults(runnerName);
}

// Back button
document.getElementById('backButton').addEventListener('click', () => {
    document.getElementById('raceDetailView').classList.add('hidden');
    document.getElementById('searchResultsView').classList.add('hidden');
    document.getElementById('raceListView').classList.remove('hidden');
});

// Close search results when clicking outside
document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
        searchResults.classList.remove('active');
    }
});

// Load data on page load
loadData();
