# Race Results Search

A clean, searchable database of race results.

## Features

- Search for runners or races with partial matching
- Browse all races in chronological order
- Click on races to see full results
- Click on runner names to see their race history
- Responsive, modern design

## GitHub Pages Setup

1. Push this repository to GitHub
2. Go to repository Settings > Pages
3. Under "Source", select "Deploy from a branch"
4. Select "main" branch and "/ (root)" folder
5. Click Save

Your site will be available at: `https://yourusername.github.io/runresults/`

## Files

### Main Site Files
- `index.html` - Main HTML structure
- `styles.css` - Styling
- `script.js` - Search and display logic

### Data Files
- `bulk.psv` - Tab-delimited race results data
- `race_stats.csv` - Pre-computed race statistics (avg time, median, pace, etc.)
- `race_categories.csv` - Category distribution per race
- `race_counties.csv` - County distribution per race
- `race_time_bins.csv` - Finish time distribution bins
- `race_pace_bins.csv` - Pace distribution bins

### Build Tool
- `generate_analytics.py` - Python script to pre-compute analytics from bulk.psv

## Regenerating Analytics

If you need to update the data in `bulk.psv`, regenerate the analytics files by running:

```bash
python3 generate_analytics.py
```

This will recreate all the CSV files with updated statistics.

## Adding External Links

To add external links (Strava, official results, etc.), you can create additional files:

### Option 1: Race Links File
Create a `race-links.csv` file:
```csv
race_name,date,url,link_type
2009 adidas Dublin Half-Marathon,2009-09-26,https://example.com/results,Official Results
```

### Option 2: Runner Links File
Create a `runner-links.csv` file:
```csv
runner_name,url,link_type
Brian Maher,https://strava.com/athletes/xxx,Strava
```

The site can be updated to load and display these links alongside the results.
