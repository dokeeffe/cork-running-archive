#!/usr/bin/env python3
"""
Generate pre-computed analytics from race results data.
This script processes bulk.psv and creates CSV files with analytics for each race.
"""

import csv
from collections import defaultdict
from datetime import datetime
import statistics

def time_to_seconds(time_str):
    """Convert HH:MM:SS to total seconds"""
    if not time_str or time_str == 'NA':
        return None
    try:
        parts = time_str.split(':')
        if len(parts) == 3:
            return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
    except:
        return None
    return None

def seconds_to_time(seconds):
    """Convert seconds to HH:MM:SS"""
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    return f"{h:02d}:{m:02d}:{s:02d}"

def seconds_to_pace(seconds, distance):
    """Convert to pace per mile (MM:SS)"""
    try:
        pace_seconds = seconds / float(distance)
        m = int(pace_seconds // 60)
        s = int(pace_seconds % 60)
        return f"{m}:{s:02d}"
    except:
        return "0:00"

def main():
    # Read and parse the PSV file
    races = defaultdict(lambda: {
        'name': '',
        'date': '',
        'distance': '',
        'results': []
    })

    print("Reading bulk.psv...")
    with open('bulk.psv', 'r', encoding='utf-8') as f:
        for line in f:
            parts = line.strip().split('\t')
            if len(parts) >= 11:
                race_name = parts[0]
                distance = parts[1]
                date = parts[2]
                first_name = parts[5]
                last_name = parts[6]
                category = parts[7]
                county = parts[8]
                position = parts[9]
                time = parts[10]

                race_key = f"{race_name}|{date}"

                if not races[race_key]['name']:
                    races[race_key]['name'] = race_name
                    races[race_key]['date'] = date
                    races[race_key]['distance'] = distance

                races[race_key]['results'].append({
                    'first_name': first_name,
                    'last_name': last_name,
                    'category': category,
                    'county': county,
                    'position': position,
                    'time': time
                })

    print(f"Found {len(races)} unique races")

    # Calculate analytics for each race
    race_stats = []
    category_distributions = []
    county_distributions = []
    time_bins_data = []
    pace_bins_data = []

    for race_key, race in races.items():
        print(f"Processing: {race['name']} ({race['date']})")

        # Extract valid times
        times = []
        for result in race['results']:
            seconds = time_to_seconds(result['time'])
            if seconds:
                times.append(seconds)

        if not times:
            continue

        # Calculate basic stats
        avg_seconds = sum(times) / len(times)
        median_seconds = statistics.median(times)
        avg_time = seconds_to_time(avg_seconds)
        median_time = seconds_to_time(median_seconds)
        avg_pace = seconds_to_pace(avg_seconds, race['distance'])

        # Count unique counties
        counties = set(r['county'] for r in race['results'] if r['county'] and r['county'] != 'NA')
        unique_counties = len(counties)

        # Store basic stats
        race_stats.append({
            'race_key': race_key,
            'race_name': race['name'],
            'date': race['date'],
            'distance': race['distance'],
            'total_runners': len(race['results']),
            'avg_time': avg_time,
            'median_time': median_time,
            'avg_pace': avg_pace,
            'unique_counties': unique_counties
        })

        # Category distribution
        category_dist = defaultdict(int)
        for result in race['results']:
            cat = result['category'] if result['category'] and result['category'] != 'NA' else 'Unknown'
            category_dist[cat] += 1

        for category, count in category_dist.items():
            category_distributions.append({
                'race_key': race_key,
                'category': category,
                'count': count
            })

        # County distribution
        county_dist = defaultdict(int)
        for result in race['results']:
            county = result['county'] if result['county'] and result['county'] != 'NA' else 'Unknown'
            county_dist[county] += 1

        # Sort and get top counties
        sorted_counties = sorted(county_dist.items(), key=lambda x: x[1], reverse=True)
        for county, count in sorted_counties:
            county_distributions.append({
                'race_key': race_key,
                'county': county,
                'count': count
            })

        # Time bins (10-minute intervals)
        time_bins = defaultdict(int)
        for t in times:
            bin_num = int(t // 600)  # 10-minute bins
            bin_start = seconds_to_time(bin_num * 600)
            time_bins[bin_start] += 1

        for bin_label, count in sorted(time_bins.items()):
            time_bins_data.append({
                'race_key': race_key,
                'bin_label': bin_label,
                'count': count
            })

        # Pace bins (1-minute per mile intervals)
        pace_bins = defaultdict(int)
        for t in times:
            try:
                pace_per_mile = t / float(race['distance'])
                bin_num = int(pace_per_mile // 60)
                bin_label = f"{bin_num}:00-{bin_num}:59"
                pace_bins[bin_label] += 1
            except:
                pass

        for bin_label, count in sorted(pace_bins.items()):
            pace_bins_data.append({
                'race_key': race_key,
                'bin_label': bin_label,
                'count': count
            })

    # Write CSV files
    print("\nWriting CSV files...")

    # Race stats
    with open('race_stats.csv', 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['race_key', 'race_name', 'date', 'distance',
                                                'total_runners', 'avg_time', 'median_time',
                                                'avg_pace', 'unique_counties'])
        writer.writeheader()
        writer.writerows(race_stats)
    print(f"✓ race_stats.csv ({len(race_stats)} rows)")

    # Category distribution
    with open('race_categories.csv', 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['race_key', 'category', 'count'])
        writer.writeheader()
        writer.writerows(category_distributions)
    print(f"✓ race_categories.csv ({len(category_distributions)} rows)")

    # County distribution
    with open('race_counties.csv', 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['race_key', 'county', 'count'])
        writer.writeheader()
        writer.writerows(county_distributions)
    print(f"✓ race_counties.csv ({len(county_distributions)} rows)")

    # Time bins
    with open('race_time_bins.csv', 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['race_key', 'bin_label', 'count'])
        writer.writeheader()
        writer.writerows(time_bins_data)
    print(f"✓ race_time_bins.csv ({len(time_bins_data)} rows)")

    # Pace bins
    with open('race_pace_bins.csv', 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['race_key', 'bin_label', 'count'])
        writer.writeheader()
        writer.writerows(pace_bins_data)
    print(f"✓ race_pace_bins.csv ({len(pace_bins_data)} rows)")

    print("\n✅ Analytics generation complete!")

if __name__ == '__main__':
    main()
