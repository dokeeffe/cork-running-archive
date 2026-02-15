let allData = [];
let races = new Map();
let runners = new Map();

// Load and parse the PSV file
async function loadData() {
    try {
        const response = await fetch('bulk.psv');
        const text = await response.text();
        const lines = text.trim().split('\n');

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

        displayRaceList();
    } catch (error) {
        console.error('Error loading data:', error);
        document.getElementById('raceList').innerHTML = '<p class="no-results">Error loading data</p>';
    }
}

// Display list of all races
function displayRaceList() {
    const raceList = document.getElementById('raceList');

    // Sort races by date (most recent first)
    const sortedRaces = Array.from(races.values()).sort((a, b) => {
        return new Date(b.date) - new Date(a.date);
    });

    if (sortedRaces.length === 0) {
        raceList.innerHTML = '<p class="no-results">No races found</p>';
        return;
    }

    raceList.innerHTML = sortedRaces.map(race => `
        <div class="race-card" onclick="showRaceDetail('${race.name}', '${race.date}')">
            <div class="race-card-title">${race.name}</div>
            <div class="race-card-meta">
                <span>📅 ${formatDate(race.date)}</span>
                <span>📏 ${race.distance} miles</span>
                <span>👥 ${race.results.length} runners</span>
            </div>
        </div>
    `).join('');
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

// Show race detail view
function showRaceDetail(raceName, date) {
    const raceKey = `${raceName}|${date}`;
    const race = races.get(raceKey);

    if (!race) return;

    document.getElementById('raceListView').classList.add('hidden');
    document.getElementById('searchResultsView').classList.add('hidden');
    document.getElementById('raceDetailView').classList.remove('hidden');

    const raceDetail = document.getElementById('raceDetail');
    raceDetail.innerHTML = `
        <div class="race-detail-header">
            <div class="race-detail-title">${race.name}</div>
            <div class="race-detail-meta">
                📅 ${formatDate(race.date)} | 📏 ${race.distance} miles | 👥 ${race.results.length} runners
            </div>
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
                ${race.results.map(result => `
                    <tr>
                        <td>${result.position}</td>
                        <td><a href="#" onclick="searchRunner('${result.firstName} ${result.lastName}'); return false;">${result.firstName} ${result.lastName}</a></td>
                        <td>${result.category || '-'}</td>
                        <td>${result.county || '-'}</td>
                        <td>${result.time}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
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
            ${sortedRaces.map(race => `
                <div class="runner-race" onclick="showRaceDetail('${race.raceName}', '${race.date}')">
                    <div class="runner-race-name">${race.raceName}</div>
                    <div class="runner-race-details">
                        📅 ${formatDate(race.date)} |
                        Position: ${race.position} |
                        Time: ${race.time} |
                        Category: ${race.category || '-'}
                    </div>
                </div>
            `).join('')}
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
        html += raceMatches.map(race => `
            <div class="search-result-item" onclick="showRaceDetail('${race.name}', '${race.date}'); clearSearch();">
                <div class="result-type">Race</div>
                <div class="result-title">${highlightMatch(race.name, query)}</div>
                <div class="result-meta">${formatDate(race.date)} • ${race.distance} miles • ${race.results.length} runners</div>
            </div>
        `).join('');
    }

    // Add runner results
    if (runnerMatches.length > 0) {
        html += runnerMatches.map(name => {
            const races = runners.get(name);
            return `
                <div class="search-result-item" onclick="showRunnerResults('${name}'); clearSearch();">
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
