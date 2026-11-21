param(
    [Parameter(Mandatory=$true)]
    [string[]]$UserIds
)

$ErrorActionPreference = "Stop"
$base = "http://localhost:5000/api/v1"
$passed = 0

function Check($condition, $message) {
    if (-not $condition) {
        throw "FAIL: $message"
    }
    $script:passed++
    Write-Host "PASS: $message" -ForegroundColor Green
}

function PostJson($url, $body) {
    Invoke-RestMethod -Uri $url -Method Post `
        -ContentType "application/json" `
        -Body ($body | ConvertTo-Json -Depth 30)
}

function IssueKey($issue) {
    return "$($issue.repositoryUrl)#$($issue.number)"
}

Check ((Invoke-RestMethod "$base/health").status -eq "ok") "Backend and database connected"

Check ($UserIds.Count -ge 2) "At least two developer profiles provided"

$queries = @(
    "javascript good first issue",
    "python help wanted"
)

$allIssues = @()

foreach ($query in $queries) {
    Write-Host "`nSearching: $query" -ForegroundColor Cyan

    $encoded = [uri]::EscapeDataString($query)
    $search = Invoke-RestMethod "$base/issues/search?q=$encoded&per_page=20"

    Check ($search.query -eq $query) "Correct search query returned"
    Check ($null -ne $search.items) "Search response includes items"

    $valid = @($search.items | Where-Object {
        $_.number -gt 0 -and
        $_.title -and
        $_.repositoryUrl
    })

    Check ($valid.Count -gt 0) "Real, normalized issues available"

    $allIssues += $valid
}

$issues = @(
    $allIssues |
    Sort-Object -Property repositoryUrl, number -Unique |
    Select-Object -First 2
)

Check ($issues.Count -eq 2) "Two distinct issues selected"

foreach ($userId in $UserIds) {
    Write-Host "`nTesting profile: $userId" -ForegroundColor Cyan

    $encodedUser = [uri]::EscapeDataString($userId)
    $profileResponse = Invoke-RestMethod "$base/profile?userId=$encodedUser"

    Check ($profileResponse.profile.user_id -eq $userId) "Saved developer profile retrieved"

    $results = @()

    foreach ($issue in $issues) {
        $body = @{
            userId = $userId
            issue = $issue
        }

        $result = PostJson "$base/issues/fit-score" $body

        Check ($result.success -eq $true) "Complete fit analysis succeeded"
        Check ($null -ne $result.analysis.extractedSkills) "Skill extraction completed"
        Check ($null -ne $result.analysis.difficulty) "Difficulty estimation completed"

        foreach ($component in @(
            "skillMatch",
            "difficultyMatch",
            "repositoryActivity",
            "freshness",
            "accessibility",
            "repositoryHealth"
        )) {
            Check ($null -ne $result.analysis.$component) "$component analysis returned"
        }

        Check (
            $null -eq $result.fitScore -or
            ($result.fitScore -ge 0 -and $result.fitScore -le 100)
        ) "Fit score valid"

        Check (
            $result.evidenceCoverage -ge 0 -and
            $result.evidenceCoverage -le 100
        ) "Evidence coverage valid"

        Check ($null -ne $result.confidence) "Evidence confidence generated"
        Check ($null -ne $result.explanation.recommendation.message) "Explanation generated"

        $results += $result
    }

    $rankBody = @{
        userId = $userId
        issues = $issues
    }

    $ranking1 = PostJson "$base/issues/rank" $rankBody
    $ranking2 = PostJson "$base/issues/rank" $rankBody

    Check ($ranking1.totalRanked -eq 2) "Both issues ranked"
    Check ($ranking2.totalRanked -eq 2) "Ranking repeat succeeded"

    $ranked = @($ranking1.items)

    Check (
        $ranked[0].rank -eq 1 -and
        $ranked[1].rank -eq 2
    ) "Sequential ranks assigned"

    Check (
        $ranked[0].fitScore -ge $ranked[1].fitScore
    ) "Ranking ordered by fit score"

    $keys1 = @($ranking1.items | ForEach-Object { IssueKey $_.issue })
    $keys2 = @($ranking2.items | ForEach-Object { IssueKey $_.issue })

    Check (
        (($keys1 -join "|") -eq ($keys2 -join "|"))
    ) "Recommendation order repeatable"

    Write-Host "`nRecommendation summary:" -ForegroundColor Yellow

    $ranking1.items |
        Select-Object rank, fitScore, difficulty, evidenceCoverage, confidence |
        Format-Table -AutoSize
}

Write-Host "`nPART 15 VERIFICATION PASSED: $passed checks" -ForegroundColor Green
