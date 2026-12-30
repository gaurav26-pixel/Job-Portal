import React from "react";
import { assets } from "../assets/assets";
import { useNavigate } from "react-router-dom";

const JobCard = ({ job }) => {
  const navigate = useNavigate();

  const descriptionText = job.description || "";
  const preview =
    descriptionText.length > 150
      ? `${descriptionText.slice(0, 150)}...`
      : descriptionText;

  const openJob = () => {
    navigate(`/apply-job/${job._id}`);
    window.scrollTo(0, 0);
  };

  return (
    <div className="bg-white p-6 shadow rounded">
      <div className="flex justify-between items-center gap-3">
        <div className="flex items-center gap-3">
          <img className="h-8" src={assets.company_icon} alt="Company Icon" />
          <span className="text-sm font-medium text-gray-600">
            {job.company}
          </span>
        </div>
        {job.domain && (
          <span className="bg-green-50 border border-green-200 text-green-700 text-xs px-2.5 py-1 rounded">
            {job.domain}
          </span>
        )}
      </div>

      <h4 className="font-medium text-xl mt-2">{job.title}</h4>

      <div className="flex items-center gap-3 mt-2 text-xs">
        <span className="bg-blue-50 border border-blue-200 px-4 py-1.5 rounded">
          {job.location}
        </span>
        <span className="bg-red-50 border border-red-200 text-red-600 px-4 py-1.5 rounded">
          {job.experience || "Fresher"}
        </span>
      </div>

      <p className="text-gray-500 text-sm mt-4">{preview}</p>

      <div className="mt-4 flex gap-4 text-sm">
        <button
          onClick={openJob}
          className="bg-blue-600 text-white px-4 py-2 rounded cursor-pointer"
        >
          Apply Now
        </button>
        <button
          onClick={openJob}
          className="text-gray-600 border border-gray-400 rounded px-4 py-2 cursor-pointer"
        >
          Learn More
        </button>
      </div>
    </div>
  );
};

export default JobCard;